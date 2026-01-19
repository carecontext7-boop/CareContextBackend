import jwt from 'jsonwebtoken';
import { Patient } from '../models/index.js';

/**
 * Extract token from Authorization header
 */
const extractTokenFromHeader = (authHeader) => {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  return authHeader.substring(7);
};

/**
 * Authenticate patient middleware - verifies patient JWT
 */
export const authenticatePatient = async (req, res, next) => {
  try {
    const token = extractTokenFromHeader(req.headers.authorization);

    if (!token) {
      return res.status(401).json({ 
        message: 'No authentication token provided',
        code: 'NO_TOKEN' 
      });
    }

    // Verify JWT token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Check if this is a patient token (not a user/doctor token)
    if (decoded.type !== 'PATIENT') {
      return res.status(401).json({
        message: 'Invalid token type. Patient authentication required.',
        code: 'INVALID_TOKEN_TYPE'
      });
    }

    // Find patient
    const patient = await Patient.findById(decoded.patientId);

    if (!patient) {
      return res.status(401).json({
        message: 'Patient not found',
        code: 'PATIENT_NOT_FOUND'
      });
    }

    if (!patient.isActive) {
      return res.status(403).json({
        message: 'Patient account is inactive',
        code: 'ACCOUNT_INACTIVE'
      });
    }

    // Attach patient info to request
    req.patient = {
      patientId: patient._id,
      healthId: patient.healthId,
      name: patient.name,
      email: patient.email,
      phone: patient.phone,
    };

    req.patientObject = patient;

    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        message: 'Invalid authentication token',
        code: 'INVALID_TOKEN',
        error: error.message,
      });
    }

    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        message: 'Authentication token has expired',
        code: 'TOKEN_EXPIRED',
        error: error.message,
      });
    }

    return res.status(500).json({
      message: 'Error authenticating patient',
      code: 'AUTH_ERROR',
      error: error.message,
    });
  }
};

/**
 * Optional patient authentication - adds patient info if token is valid
 * Does not block request if token is missing/invalid
 */
export const optionalPatientAuth = async (req, res, next) => {
  try {
    const token = extractTokenFromHeader(req.headers.authorization);

    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      if (decoded.type === 'PATIENT') {
        const patient = await Patient.findById(decoded.patientId);

        if (patient && patient.isActive) {
          req.patient = {
            patientId: patient._id,
            healthId: patient.healthId,
            name: patient.name,
            email: patient.email,
            phone: patient.phone,
          };
          req.patientObject = patient;
        }
      }
    }
  } catch (error) {
    // Token is invalid, but we don't reject the request
    req.patient = null;
  }

  next();
};

/**
 * Verify patient owns the resource
 * Expects req.patient.patientId and req.params.patientId to match
 */
export const verifyPatientOwnership = (req, res, next) => {
  if (!req.patient) {
    return res.status(401).json({ 
      message: 'Patient authentication required',
      code: 'AUTH_REQUIRED' 
    });
  }

  const resourcePatientId = req.params.patientId || 
                           req.params.id || 
                           req.body.patientId;

  if (!resourcePatientId) {
    return res.status(400).json({
      message: 'Patient ID required in request',
      code: 'PATIENT_ID_REQUIRED'
    });
  }

  // Allow if patient owns the resource
  if (req.patient.patientId.toString() === resourcePatientId.toString()) {
    return next();
  }

  return res.status(403).json({
    message: 'Access denied. You can only access your own data.',
    code: 'ACCESS_DENIED'
  });
};

/**
 * Generate patient JWT token
 * @param {Object} patient - Patient document
 * @param {string} expiresIn - Token expiration (default: 24h)
 * @returns {string} JWT token
 */
export const generatePatientToken = (patient, expiresIn = '24h') => {
  const payload = {
    patientId: patient._id,
    healthId: patient.healthId,
    type: 'PATIENT', // Distinguish from user tokens
    iat: Math.floor(Date.now() / 1000),
  };

  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn,
    audience: 'healthcare-app',
    issuer: 'healthcare-api',
  });
};

export default {
  authenticatePatient,
  optionalPatientAuth,
  verifyPatientOwnership,
  generatePatientToken,
};
