import { ConsentSession, Patient, User, AuditLog } from '../models/index.js';
import mongoose from 'mongoose';

/**
 * Helper function to calculate expiry date
 * @param {number} days - Number of days until expiration
 * @returns {Date} - Expiration date
 */
const calculateExpiryDate = (days) => {
  if (!days || days <= 0) {
    throw new Error('Days must be a positive number');
  }
  
  const maxDays = 365; // Maximum 1 year
  const validDays = Math.min(days, maxDays);
  
  const expiryDate = new Date();
  expiryDate.setDate(expiryDate.getDate() + validDays);
  return expiryDate;
};

/**
 * Helper function to get IP address from request
 */
const getIpAddress = (req) => {
  return req.ip || 
         req.headers['x-forwarded-for']?.split(',')[0] || 
         req.connection?.remoteAddress || 
         req.socket?.remoteAddress ||
         'unknown';
};

/**
 * Helper function to get device info from request
 */
const getDeviceInfo = (req) => {
  const userAgent = req.headers['user-agent'] || 'unknown';
  return userAgent.substring(0, 500); // Limit to 500 characters
};

/**
 * Validate scopes array
 */
const validateScopes = (scopes) => {
  const validScopes = [
    'READ_BASIC',
    'READ_MEDICAL',
    'READ_PRESCRIPTIONS',
    'READ_LAB_RESULTS',
    'WRITE_MEDICAL',
    'WRITE_PRESCRIPTIONS',
    'FULL_ACCESS',
  ];

  if (!Array.isArray(scopes) || scopes.length === 0) {
    throw new Error('Scopes must be a non-empty array');
  }

  const invalidScopes = scopes.filter(scope => !validScopes.includes(scope));
  if (invalidScopes.length > 0) {
    throw new Error(`Invalid scopes: ${invalidScopes.join(', ')}`);
  }

  return true;
};

/**
 * Create a new consent session
 * @route POST /api/consents
 * @access Private - PATIENT only (patient grants access to doctor)
 * @body {
 *   grantedToEmail: string,
 *   scopes: string[],
 *   purpose: string,
 *   durationDays: number (default: 30, max: 365)
 * }
 */
export const createConsent = async (req, res) => {
  try {
    const { 
      grantedToEmail, 
      scopes, 
      purpose, 
      durationDays = 30 
    } = req.body;

    // Patient is authenticated - req.patient contains patient info
    const authenticatedPatient = req.patient;

    // Validation
    if (!grantedToEmail) {
      return res.status(400).json({ 
        message: 'Doctor email is required' 
      });
    }

    if (!purpose || purpose.trim().length < 5) {
      return res.status(400).json({ 
        message: 'Purpose is required and must be at least 5 characters' 
      });
    }

    if (purpose.length > 500) {
      return res.status(400).json({ 
        message: 'Purpose cannot exceed 500 characters' 
      });
    }

    // Validate scopes
    try {
      validateScopes(scopes);
    } catch (error) {
      return res.status(400).json({ 
        message: error.message 
      });
    }

    // Validate duration
    const parsedDuration = parseInt(durationDays, 10);
    if (isNaN(parsedDuration) || parsedDuration <= 0) {
      return res.status(400).json({ 
        message: 'Duration days must be a positive number' 
      });
    }

    if (parsedDuration > 365) {
      return res.status(400).json({ 
        message: 'Duration cannot exceed 365 days' 
      });
    }

    // Get patient from authenticated session
    const patient = await Patient.findById(authenticatedPatient.patientId);
    if (!patient) {
      return res.status(404).json({ 
        message: 'Patient not found' 
      });
    }

    if (!patient.isActive) {
      return res.status(403).json({ 
        message: 'Your account is inactive' 
      });
    }

    // Find user to grant consent to
    const grantedToUser = await User.findOne({ 
      email: grantedToEmail.toLowerCase() 
    });
    
    if (!grantedToUser) {
      return res.status(404).json({ 
        message: 'User not found with the provided email' 
      });
    }

    if (!grantedToUser.isActive) {
      return res.status(400).json({ 
        message: 'User is not active' 
      });
    }

    // Validate that grantedTo user is a doctor or admin
    if (!['DOCTOR', 'ADMIN'].includes(grantedToUser.role)) {
      return res.status(400).json({ 
        message: 'Consent can only be granted to doctors or admins' 
      });
    }

    // Check if there's already an active consent between patient and user
    const existingConsent = await ConsentSession.findOne({
      patient: patient._id,
      grantedTo: grantedToUser._id,
      status: 'ACTIVE',
      expiresAt: { $gt: new Date() },
    });

    if (existingConsent) {
      return res.status(409).json({ 
        message: 'An active consent already exists between this patient and user',
        existingConsent: {
          id: existingConsent._id,
          scopes: existingConsent.scopes,
          purpose: existingConsent.purpose,
          expiresAt: existingConsent.expiresAt,
          createdAt: existingConsent.createdAt,
        }
      });
    }

    // Calculate expiry date
    let expiresAt;
    try {
      expiresAt = calculateExpiryDate(parsedDuration);
    } catch (error) {
      return res.status(400).json({ 
        message: error.message 
      });
    }

    // Get request metadata
    const createdByIp = getIpAddress(req);
    const createdByDevice = getDeviceInfo(req);

    // Create consent session
    const consentSession = new ConsentSession({
      patient: patient._id,
      grantedTo: grantedToUser._id,
      scopes,
      purpose: purpose.trim(),
      status: 'ACTIVE',
      expiresAt,
      createdByIp,
      createdByDevice,
    });

    await consentSession.save();

    // Create audit log entry
    await AuditLog.createLog({
      actorId: patient._id, // Patient is the actor
      actionType: 'CREATE_CONSENT',
      targetId: consentSession._id,
      targetType: 'ConsentSession',
      metadata: {
        patientId: patient._id,
        patientHealthId: patient.healthId,
        grantedToUserId: grantedToUser._id,
        grantedToEmail: grantedToUser.email,
        scopes,
        purpose: purpose.trim(),
        durationDays: parsedDuration,
        expiresAt,
        createdByPatient: true,
      },
      ipAddress: createdByIp,
      userAgent: req.headers['user-agent'],
    });

    // Populate references for response
    await consentSession.populate([
      { path: 'patient', select: 'healthId name phone' },
      { path: 'grantedTo', select: 'name email role' },
    ]);

    res.status(201).json({
      message: 'Consent session created successfully',
      consent: {
        id: consentSession._id,
        patient: {
          id: consentSession.patient._id,
          healthId: consentSession.patient.healthId,
          name: consentSession.patient.name,
        },
        grantedTo: {
          id: consentSession.grantedTo._id,
          name: consentSession.grantedTo.name,
          email: consentSession.grantedTo.email,
          role: consentSession.grantedTo.role,
        },
        scopes: consentSession.scopes,
        purpose: consentSession.purpose,
        status: consentSession.status,
        expiresAt: consentSession.expiresAt,
        createdAt: consentSession.createdAt,
        isValid: consentSession.isValid,
      },
    });
  } catch (error) {
    console.error('Error creating consent:', error);
    
    // Handle mongoose validation errors
    if (error.name === 'ValidationError') {
      const errors = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({
        message: 'Validation error',
        errors,
      });
    }

    res.status(500).json({
      message: 'Error creating consent session',
      error: error.message,
    });
  }
};

/**
 * List consents created by the authenticated patient
 * @route GET /api/consents/my-consents
 * @access Private - PATIENT only
 * @query status - Filter by status (ACTIVE, EXPIRED, REVOKED)
 * @query page - Page number (default: 1)
 * @query limit - Items per page (default: 10, max: 100)
 */
export const listConsentsForPatient = async (req, res) => {
  try {
    const {
      status,
      page = 1,
      limit = 10,
    } = req.query;

    // Patient is authenticated
    const authenticatedPatient = req.patient;

    // Find patient
    const patient = await Patient.findById(authenticatedPatient.patientId);
    if (!patient) {
      return res.status(404).json({ 
        message: 'Patient not found' 
      });
    }

    // Build query filter - patient sees only their own consents
    const filter = {
      patient: patient._id
    };

    // Status filtering
    if (status) {
      if (!['ACTIVE', 'EXPIRED', 'REVOKED'].includes(status)) {
        return res.status(400).json({
          message: 'Invalid status. Must be ACTIVE, EXPIRED, or REVOKED',
        });
      }
      filter.status = status;
    }

    // Pagination
    const pageNum = parseInt(page, 10);
    const limitNum = Math.min(parseInt(limit, 10), 100);
    const skip = (pageNum - 1) * limitNum;

    // Execute query
    const [consents, totalCount] = await Promise.all([
      ConsentSession.find(filter)
        .populate([
          { path: 'patient', select: 'healthId name phone' },
          { path: 'grantedTo', select: 'name email role' },
        ])
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      ConsentSession.countDocuments(filter),
    ]);

    // Format response
    const formattedConsents = consents.map((consent) => ({
      id: consent._id,
      patient: {
        id: consent.patient._id,
        healthId: consent.patient.healthId,
        name: consent.patient.name,
        phone: consent.patient.phone,
      },
      grantedTo: {
        id: consent.grantedTo._id,
        name: consent.grantedTo.name,
        email: consent.grantedTo.email,
        role: consent.grantedTo.role,
      },
      scopes: consent.scopes,
      purpose: consent.purpose,
      status: consent.status,
      expiresAt: consent.expiresAt,
      revokedAt: consent.revokedAt,
      createdAt: consent.createdAt,
      updatedAt: consent.updatedAt,
      isValid: consent.isValid,
      isExpired: consent.isExpired(),
    }));

    res.status(200).json({
      consents: formattedConsents,
      pagination: {
        currentPage: pageNum,
        totalPages: Math.ceil(totalCount / limitNum),
        totalItems: totalCount,
        itemsPerPage: limitNum,
        hasNextPage: pageNum < Math.ceil(totalCount / limitNum),
        hasPreviousPage: pageNum > 1,
      },
      filters: {
        status: status || null,
      },
    });
  } catch (error) {
    console.error('Error listing patient consents:', error);
    res.status(500).json({
      message: 'Error listing your consent sessions',
      error: error.message,
    });
  }
};

/**
 * List consents granted to the authenticated doctor
 * @route GET /api/consents/granted-to-me
 * @access Private - DOCTOR, ADMIN
 * @query status - Filter by status (ACTIVE, EXPIRED, REVOKED)
 * @query patientHealthId - Filter by patient (ADMIN only)
 * @query page - Page number (default: 1)
 * @query limit - Items per page (default: 10, max: 100)
 */
export const listConsentsForDoctor = async (req, res) => {
  try {
    const {
      status,
      patientHealthId,
      page = 1,
      limit = 10,
    } = req.query;

    // Build query filter
    const filter = {};

    // RBAC: Role-based filtering
    if (req.user.role === 'DOCTOR') {
      // Doctors see only consents granted to them
      filter.grantedTo = req.user.userId;

    } else if (req.user.role === 'ADMIN' || req.user.role === 'SYS_ADMIN') {
      // Admins can see all consents
      // Optionally filter by patient if provided
      if (patientHealthId) {
        const patient = await Patient.findOne({ healthId: patientHealthId });
        if (!patient) {
          return res.status(404).json({ 
            message: 'Patient not found' 
          });
        }
        filter.patient = patient._id;
      }
    } else {
      return res.status(403).json({
        message: 'Insufficient permissions to list consents',
      });
    }

    // Status filtering
    if (status) {
      if (!['ACTIVE', 'EXPIRED', 'REVOKED'].includes(status)) {
        return res.status(400).json({
          message: 'Invalid status. Must be ACTIVE, EXPIRED, or REVOKED',
        });
      }
      filter.status = status;
    }

    // Pagination
    const pageNum = parseInt(page, 10);
    const limitNum = Math.min(parseInt(limit, 10), 100);
    const skip = (pageNum - 1) * limitNum;

    // Execute query
    const [consents, totalCount] = await Promise.all([
      ConsentSession.find(filter)
        .populate([
          { path: 'patient', select: 'healthId name phone' },
          { path: 'grantedTo', select: 'name email role' },
        ])
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      ConsentSession.countDocuments(filter),
    ]);

    // Format response
    const formattedConsents = consents.map((consent) => ({
      id: consent._id,
      patient: {
        id: consent.patient._id,
        healthId: consent.patient.healthId,
        name: consent.patient.name,
        phone: consent.patient.phone,
      },
      grantedTo: {
        id: consent.grantedTo._id,
        name: consent.grantedTo.name,
        email: consent.grantedTo.email,
        role: consent.grantedTo.role,
      },
      scopes: consent.scopes,
      purpose: consent.purpose,
      status: consent.status,
      expiresAt: consent.expiresAt,
      revokedAt: consent.revokedAt,
      createdAt: consent.createdAt,
      updatedAt: consent.updatedAt,
      isValid: consent.isValid,
      isExpired: consent.isExpired(),
    }));

    res.status(200).json({
      consents: formattedConsents,
      pagination: {
        currentPage: pageNum,
        totalPages: Math.ceil(totalCount / limitNum),
        totalItems: totalCount,
        itemsPerPage: limitNum,
        hasNextPage: pageNum < Math.ceil(totalCount / limitNum),
        hasPreviousPage: pageNum > 1,
      },
      filters: {
        status: status || null,
        patientHealthId: patientHealthId || null,
        role: req.user.role,
      },
    });
  } catch (error) {
    console.error('Error listing doctor consents:', error);
    res.status(500).json({
      message: 'Error listing consent sessions',
      error: error.message,
    });
  }
};

/**
 * Get consent by ID
 * @route GET /api/consents/:id
 * @access Private - PATIENT (owns consent) or DOCTOR (grantee) with doctor JWT
 */
export const getConsentById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ 
        message: 'Invalid consent ID format' 
      });
    }

    const consent = await ConsentSession.findById(id).populate([
      { path: 'patient', select: 'healthId name phone' },
      { path: 'grantedTo', select: 'name email role' },
    ]);

    if (!consent) {
      return res.status(404).json({ 
        message: 'Consent session not found' 
      });
    }

    // Authorization check
    const authenticatedPatient = req.patient;
    
    // Check if patient owns this consent
    if (consent.patient._id.toString() !== authenticatedPatient.patientId.toString()) {
      return res.status(403).json({
        message: 'You can only view your own consents',
      });
    }

    res.status(200).json({
      consent: {
        id: consent._id,
        patient: {
          id: consent.patient._id,
          healthId: consent.patient.healthId,
          name: consent.patient.name,
          phone: consent.patient.phone,
        },
        grantedTo: {
          id: consent.grantedTo._id,
          name: consent.grantedTo.name,
          email: consent.grantedTo.email,
          role: consent.grantedTo.role,
        },
        scopes: consent.scopes,
        purpose: consent.purpose,
        status: consent.status,
        expiresAt: consent.expiresAt,
        revokedAt: consent.revokedAt,
        createdAt: consent.createdAt,
        updatedAt: consent.updatedAt,
        createdByIp: consent.createdByIp,
        createdByDevice: consent.createdByDevice,
        isValid: consent.isValid,
        isExpired: consent.isExpired(),
      },
    });
  } catch (error) {
    console.error('Error fetching consent:', error);
    res.status(500).json({
      message: 'Error fetching consent session',
      error: error.message,
    });
  }
};

/**
 * Revoke a consent session
 * @route POST /api/consents/:id/revoke
 * @access Private - PATIENT only (who created the consent)
 * @body { reason? }
 */
export const revokeConsent = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    // Patient is authenticated
    const authenticatedPatient = req.patient;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ 
        message: 'Invalid consent ID format' 
      });
    }

    // Find consent
    const consent = await ConsentSession.findById(id).populate([
      { path: 'patient', select: 'healthId name phone' },
      { path: 'grantedTo', select: 'name email role' },
    ]);

    if (!consent) {
      return res.status(404).json({ 
        message: 'Consent session not found' 
      });
    }

    // Authorization check - only the patient who created the consent can revoke it
    if (consent.patient._id.toString() !== authenticatedPatient.patientId.toString()) {
      return res.status(403).json({
        message: 'You can only revoke consents that you created.',
      });
    }

    // Check if already revoked
    if (consent.status === 'REVOKED') {
      return res.status(400).json({
        message: 'Consent session is already revoked',
        revokedAt: consent.revokedAt,
      });
    }

    // Revoke the consent
    try {
      await consent.revoke();
    } catch (error) {
      return res.status(400).json({
        message: error.message,
      });
    }

    // Create audit log entry
    await AuditLog.createLog({
      actorId: consent.patient._id,
      actionType: 'REVOKE_CONSENT',
      targetId: consent._id,
      targetType: 'ConsentSession',
      metadata: {
        patientId: consent.patient._id,
        patientHealthId: consent.patient.healthId,
        grantedToUserId: consent.grantedTo._id,
        grantedToEmail: consent.grantedTo.email,
        scopes: consent.scopes,
        revokedAt: consent.revokedAt,
        reason: reason || 'No reason provided',
        revokedByPatient: true,
      },
      ipAddress: getIpAddress(req),
      userAgent: req.headers['user-agent'],
    });

    res.status(200).json({
      message: 'Consent session revoked successfully. Doctor access removed.',
      consent: {
        id: consent._id,
        patient: {
          id: consent.patient._id,
          healthId: consent.patient.healthId,
          name: consent.patient.name,
        },
        grantedTo: {
          id: consent.grantedTo._id,
          name: consent.grantedTo.name,
          email: consent.grantedTo.email,
        },
        scopes: consent.scopes,
        purpose: consent.purpose,
        status: consent.status,
        expiresAt: consent.expiresAt,
        revokedAt: consent.revokedAt,
        createdAt: consent.createdAt,
        isValid: consent.isValid,
      },
    });
  } catch (error) {
    console.error('Error revoking consent:', error);
    res.status(500).json({
      message: 'Error revoking consent session',
      error: error.message,
    });
  }
};

