import { ConsentSession, Patient, User } from '../models/index.js';

/**
 * Middleware to require valid consent before accessing patient data
 * 
 * @param {string|string[]} requiredScopes - Required scope(s) for the operation
 * @returns {Function} Express middleware function
 * 
 * @example
 * // Single scope
 * router.get('/patients/:patientId/medical-records', 
 *   authenticate,
 *   requireConsent('READ_MEDICAL'),
 *   getMedicalRecords
 * );
 * 
 * @example
 * // Multiple scopes (any one required)
 * router.get('/patients/:patientId/data',
 *   authenticate,
 *   requireConsent(['READ_MEDICAL', 'READ_PRESCRIPTIONS']),
 *   getPatientData
 * );
 */
export const requireConsent = (requiredScopes) => {
  // Normalize scopes to array
  const scopesArray = Array.isArray(requiredScopes) ? requiredScopes : [requiredScopes];

  return async (req, res, next) => {
    try {
      // 1. Check authentication
      if (!req.user) {
        return res.status(401).json({
          message: 'Authentication required',
          code: 'AUTH_REQUIRED',
        });
      }

      // 2. Extract patient identifier from request
      // Support multiple parameter names for flexibility
      const patientId = req.params.patientId || 
                       req.params.id || 
                       req.body.patientId ||
                       req.query.patientId;

      const patientHealthId = req.params.patientHealthId || 
                             req.body.patientHealthId ||
                             req.query.patientHealthId;

      if (!patientId && !patientHealthId) {
        return res.status(400).json({
          message: 'Patient identifier required (patientId or patientHealthId)',
          code: 'PATIENT_ID_REQUIRED',
        });
      }

      // 3. Find patient
      let patient;
      if (patientHealthId) {
        patient = await Patient.findOne({ healthId: patientHealthId });
      } else {
        patient = await Patient.findById(patientId);
      }

      if (!patient) {
        return res.status(404).json({
          message: 'Patient not found',
          code: 'PATIENT_NOT_FOUND',
        });
      }

      // 4. Admins bypass consent checks
      if (req.user.role === 'ADMIN' || req.user.role === 'SYS_ADMIN') {
        // Attach patient to request for downstream use
        req.patient = patient;
        req.consentBypass = true;
        req.consentBypassReason = 'ADMIN_ACCESS';
        return next();
      }

      // 5. Check if user is accessing their own data (if they're also a patient)
      // This is an edge case but might be relevant
      const currentUser = await User.findById(req.user.userId);
      if (currentUser && currentUser.role === 'DOCTOR') {
        // Doctors must have consent to access patient data
        // Continue with consent check
      }

      // 6. Find active consent between patient and current user
      const consent = await ConsentSession.findOne({
        patient: patient._id,
        grantedTo: req.user.userId,
      })
      .populate('patient', 'healthId name')
      .populate('grantedTo', 'name email role');

      // 7. Check if consent exists
      if (!consent) {
        return res.status(403).json({
          message: 'No consent found. Patient has not granted you access to their data.',
          code: 'CONSENT_NOT_FOUND',
          details: {
            patientId: patient._id,
            patientHealthId: patient.healthId,
            doctorId: req.user.userId,
            requiredScopes: scopesArray,
          },
        });
      }

      // 8. Check if consent is revoked
      if (consent.status === 'REVOKED') {
        return res.status(403).json({
          message: 'Consent has been revoked. Access denied.',
          code: 'CONSENT_REVOKED',
          details: {
            consentId: consent._id,
            revokedAt: consent.revokedAt,
            originalScopes: consent.scopes,
            originalPurpose: consent.purpose,
          },
        });
      }

      // 9. Check if consent is expired
      const now = new Date();
      if (consent.expiresAt <= now) {
        return res.status(403).json({
          message: 'Consent has expired. Please request renewed consent from the patient.',
          code: 'CONSENT_EXPIRED',
          details: {
            consentId: consent._id,
            expiresAt: consent.expiresAt,
            expiredSince: Math.floor((now - consent.expiresAt) / (1000 * 60 * 60 * 24)), // days
            originalScopes: consent.scopes,
          },
        });
      }

      // 10. Update status to EXPIRED if it hasn't been updated yet
      if (consent.status === 'ACTIVE' && consent.expiresAt <= now) {
        consent.status = 'EXPIRED';
        await consent.save();
        
        return res.status(403).json({
          message: 'Consent has expired. Please request renewed consent from the patient.',
          code: 'CONSENT_EXPIRED',
          details: {
            consentId: consent._id,
            expiresAt: consent.expiresAt,
          },
        });
      }

      // 11. Check if consent status is ACTIVE
      if (consent.status !== 'ACTIVE') {
        return res.status(403).json({
          message: `Consent is not active. Current status: ${consent.status}`,
          code: 'CONSENT_NOT_ACTIVE',
          details: {
            consentId: consent._id,
            status: consent.status,
            expiresAt: consent.expiresAt,
          },
        });
      }

      // 12. Validate scope - check if consent has at least one required scope
      const hasFullAccess = consent.scopes.includes('FULL_ACCESS');
      const hasRequiredScope = scopesArray.some(scope => consent.scopes.includes(scope));

      if (!hasFullAccess && !hasRequiredScope) {
        return res.status(403).json({
          message: 'Consent does not include required scope for this operation.',
          code: 'INSUFFICIENT_SCOPE',
          details: {
            consentId: consent._id,
            grantedScopes: consent.scopes,
            requiredScopes: scopesArray,
            missingScopes: scopesArray.filter(scope => !consent.scopes.includes(scope)),
          },
        });
      }

      // 13. All checks passed - attach consent and patient to request
      req.consent = consent;
      req.patient = patient;
      req.consentBypass = false;
      req.grantedScopes = consent.scopes;

      // 14. Log access attempt (optional - can be enabled for audit)
      // await logConsentAccess(req.user.userId, consent._id, scopesArray, req.ip);

      next();
    } catch (error) {
      console.error('Error in requireConsent middleware:', error);
      return res.status(500).json({
        message: 'Error validating consent',
        code: 'CONSENT_CHECK_ERROR',
        error: error.message,
      });
    }
  };
};

/**
 * Middleware to require specific consent scope
 * Alias for requireConsent for backwards compatibility
 */
export const requireScope = requireConsent;

/**
 * Middleware to check if user has ANY consent (regardless of scope)
 * Useful for general patient data access
 */
export const requireAnyConsent = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        message: 'Authentication required',
        code: 'AUTH_REQUIRED',
      });
    }

    const patientId = req.params.patientId || req.params.id;
    if (!patientId) {
      return res.status(400).json({
        message: 'Patient ID required',
        code: 'PATIENT_ID_REQUIRED',
      });
    }

    const patient = await Patient.findById(patientId);
    if (!patient) {
      return res.status(404).json({
        message: 'Patient not found',
        code: 'PATIENT_NOT_FOUND',
      });
    }

    // Admins bypass
    if (req.user.role === 'ADMIN' || req.user.role === 'SYS_ADMIN') {
      req.patient = patient;
      req.consentBypass = true;
      return next();
    }

    // Find any active, non-expired consent
    const consent = await ConsentSession.findOne({
      patient: patient._id,
      grantedTo: req.user.userId,
      status: 'ACTIVE',
      expiresAt: { $gt: new Date() },
    });

    if (!consent) {
      return res.status(403).json({
        message: 'No valid consent found for this patient',
        code: 'NO_VALID_CONSENT',
      });
    }

    req.consent = consent;
    req.patient = patient;
    req.grantedScopes = consent.scopes;

    next();
  } catch (error) {
    console.error('Error in requireAnyConsent middleware:', error);
    return res.status(500).json({
      message: 'Error validating consent',
      code: 'CONSENT_CHECK_ERROR',
      error: error.message,
    });
  }
};

/**
 * Middleware to optionally check consent but not require it
 * Attaches consent info if available, but continues even if not
 * Useful for endpoints that have different behavior based on consent
 */
export const optionalConsent = (requiredScopes) => {
  const scopesArray = Array.isArray(requiredScopes) ? requiredScopes : [requiredScopes];

  return async (req, res, next) => {
    try {
      if (!req.user) {
        req.hasConsent = false;
        return next();
      }

      const patientId = req.params.patientId || req.params.id;
      if (!patientId) {
        req.hasConsent = false;
        return next();
      }

      const patient = await Patient.findById(patientId);
      if (!patient) {
        req.hasConsent = false;
        return next();
      }

      // Admins always have access
      if (req.user.role === 'ADMIN' || req.user.role === 'SYS_ADMIN') {
        req.patient = patient;
        req.hasConsent = true;
        req.consentBypass = true;
        return next();
      }

      const consent = await ConsentSession.findOne({
        patient: patient._id,
        grantedTo: req.user.userId,
        status: 'ACTIVE',
        expiresAt: { $gt: new Date() },
      });

      if (consent) {
        const hasFullAccess = consent.scopes.includes('FULL_ACCESS');
        const hasRequiredScope = scopesArray.some(scope => consent.scopes.includes(scope));

        if (hasFullAccess || hasRequiredScope) {
          req.consent = consent;
          req.patient = patient;
          req.hasConsent = true;
          req.grantedScopes = consent.scopes;
        } else {
          req.hasConsent = false;
          req.insufficientScope = true;
          req.grantedScopes = consent.scopes;
        }
      } else {
        req.hasConsent = false;
      }

      next();
    } catch (error) {
      console.error('Error in optionalConsent middleware:', error);
      req.hasConsent = false;
      next();
    }
  };
};

/**
 * Helper function to check if a consent has specific scope
 * Can be used in controllers for additional checks
 * 
 * @param {Object} consent - Consent session object
 * @param {string|string[]} requiredScopes - Required scope(s)
 * @returns {boolean} - True if consent has required scope
 */
export const hasScope = (consent, requiredScopes) => {
  if (!consent || !consent.scopes) {
    return false;
  }

  const scopesArray = Array.isArray(requiredScopes) ? requiredScopes : [requiredScopes];
  
  // FULL_ACCESS grants all permissions
  if (consent.scopes.includes('FULL_ACCESS')) {
    return true;
  }

  // Check if consent has at least one of the required scopes
  return scopesArray.some(scope => consent.scopes.includes(scope));
};

/**
 * Helper function to check if consent is valid (active and not expired)
 * Can be used in controllers for additional checks
 * 
 * @param {Object} consent - Consent session object
 * @returns {Object} - { isValid: boolean, reason: string }
 */
export const isConsentValid = (consent) => {
  if (!consent) {
    return { isValid: false, reason: 'CONSENT_NOT_FOUND' };
  }

  if (consent.status === 'REVOKED') {
    return { isValid: false, reason: 'CONSENT_REVOKED' };
  }

  if (consent.status === 'EXPIRED') {
    return { isValid: false, reason: 'CONSENT_EXPIRED' };
  }

  if (consent.expiresAt <= new Date()) {
    return { isValid: false, reason: 'CONSENT_EXPIRED' };
  }

  if (consent.status !== 'ACTIVE') {
    return { isValid: false, reason: 'CONSENT_NOT_ACTIVE' };
  }

  return { isValid: true, reason: null };
};

/**
 * Middleware to log consent access for audit purposes
 * Should be used after requireConsent to log successful access
 */
export const logConsentAccess = async (req, res, next) => {
  try {
    if (req.consent && !req.consentBypass) {
      // Import AuditLog here to avoid circular dependencies
      const { AuditLog } = await import('../models/index.js');
      
      await AuditLog.createLog({
        actorId: req.user.userId,
        actionType: 'ACCESS_WITH_CONSENT',
        targetId: req.consent._id,
        targetType: 'ConsentSession',
        metadata: {
          consentId: req.consent._id,
          patientId: req.patient._id,
          patientHealthId: req.patient.healthId,
          grantedScopes: req.grantedScopes,
          requestPath: req.path,
          requestMethod: req.method,
        },
        ipAddress: req.ip || req.connection?.remoteAddress,
        userAgent: req.headers['user-agent'],
      });
    }
    next();
  } catch (error) {
    // Don't fail the request if logging fails
    console.error('Error logging consent access:', error);
    next();
  }
};

export default {
  requireConsent,
  requireScope,
  requireAnyConsent,
  optionalConsent,
  hasScope,
  isConsentValid,
  logConsentAccess,
};
