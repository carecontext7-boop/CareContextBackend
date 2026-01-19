import { ConsentSession } from '../models/index.js';

/**
 * Consent Guard Middleware
 * 
 * Simple middleware to check if there's an active consent between a doctor and patient.
 * 
 * Requirements:
 * - Doctor must be authenticated (req.user._id must exist)
 * - Patient ID must be in req.params.patientId
 * - An active, non-expired, non-revoked consent must exist
 * 
 * @usage
 * router.get('/patients/:patientId/data', 
 *   authenticate, 
 *   consentGuard,
 *   getPatientData
 * );
 */
export const consentGuard = async (req, res, next) => {
  try {
    // 1. Read doctor ID from authenticated user
    const doctorId = req.user?._id || req.user?.userId;
    
    if (!doctorId) {
      return res.status(401).json({
        message: 'Authentication required',
        error: 'AUTHENTICATION_REQUIRED',
      });
    }

    // 2. Read patient ID from request parameters
    const patientId = req.params.patientId;
    
    if (!patientId) {
      return res.status(400).json({
        message: 'Patient ID is required in request parameters',
        error: 'PATIENT_ID_REQUIRED',
      });
    }

    // 3. Query for active consent
    const now = new Date();
    const consent = await ConsentSession.findOne({
      patient: patientId,
      grantedTo: doctorId,
      status: 'ACTIVE',
      revokedAt: null,
      expiresAt: { $gt: now },
    });

    // 4. If no active consent found, return 403
    if (!consent) {
      return res.status(403).json({
        message: 'No active consent found',
        error: 'NO_ACTIVE_CONSENT',
      });
    }

    // 5. Attach consent to request object
    req.consent = consent;

    // 6. Proceed to next middleware
    next();
  } catch (error) {
    console.error('Error in consentGuard middleware:', error);
    return res.status(500).json({
      message: 'Error checking consent',
      error: error.message,
    });
  }
};

export default consentGuard;
