import { verifyToken, extractTokenFromHeader } from '../utils/sessionHelpers.js';
import { User, Patient } from '../models/index.js';
import jwt from 'jsonwebtoken';

/**
 * Authenticate middleware - verifies JWT and session
 * Supports both User tokens (with session) and Patient tokens (without session)
 */
export const authenticate = async (req, res, next) => {
  try {
    const token = extractTokenFromHeader(req.headers.authorization);

    if (!token) {
      return res.status(401).json({ message: 'No token provided' });
    }

    // First, decode the token to check its type
    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      issuer: 'healthcare-api',
      audience: 'healthcare-app',
    });

    // Check if this is a patient token
    if (decoded.type === 'PATIENT') {
      // Patient tokens don't have sessions
      const patient = await Patient.findById(decoded.patientId);

      if (!patient) {
        return res.status(401).json({
          message: 'Patient not found',
          error: 'PATIENT_NOT_FOUND',
        });
      }

      if (!patient.isActive) {
        return res.status(403).json({
          message: 'Patient account is inactive',
          error: 'ACCOUNT_INACTIVE',
        });
      }

      // Attach patient info to request in the same format as user
      req.user = {
        userId: decoded.patientId,
        email: patient.email,
        role: 'PATIENT',
        patientProfile: patient._id,
      };

      req.patient = patient;
      req.session = null; // Patients don't have sessions

    } else {
      // User tokens (DOCTOR, ADMIN, etc.) require session verification
      const { decoded: userDecoded, session } = await verifyToken(token);
      console.log(userDecoded);

      // Attach user info to request
      req.user = {
        userId: userDecoded.userId,
        email: userDecoded.email,
        role: userDecoded.role,
        jwtId: userDecoded.jwtId,
      };

      req.session = session;
    }

    next();
  } catch (error) {
    return res.status(401).json({
      message: 'Invalid or expired token',
      error: error.message,
    });
  }
};

/**
 * Authorize middleware - checks if user has required role
 * @param {Array<string>} roles - Array of allowed roles
 */
export const authorize = (...roles) => {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        message: 'Insufficient permissions',
        required: roles,
        current: req.user.role,
      });
    }

    next();
  };
};

/**
 * Optional authenticate - adds user info if token is valid, but doesn't require it
 * Supports both User tokens (with session) and Patient tokens (without session)
 */
export const optionalAuth = async (req, res, next) => {
  try {
    const token = extractTokenFromHeader(req.headers.authorization);

    if (token) {
      // Decode token to check type
      const decoded = jwt.verify(token, process.env.JWT_SECRET, {
        issuer: 'healthcare-api',
        audience: 'healthcare-app',
      });

      // Check if this is a patient token
      if (decoded.type === 'PATIENT') {
        const patient = await Patient.findById(decoded.patientId);

        if (patient && patient.isActive) {
          req.user = {
            userId: decoded.patientId,
            email: patient.email,
            role: 'PATIENT',
            patientProfile: patient._id,
          };
          req.patient = patient;
          req.session = null;
        }
      } else {
        // User token with session
        const { decoded: userDecoded, session } = await verifyToken(token);

        req.user = {
          userId: userDecoded.userId,
          email: userDecoded.email,
          role: userDecoded.role,
          jwtId: userDecoded.jwtId,
        };

        req.session = session;
      }
    }
  } catch (error) {
    // Token is invalid, but we don't reject the request
    req.user = null;
  }

  next();
};

/**
 * Check if user owns the resource
 * Expects req.user.userId and req.params.userId to match
 */
export const checkOwnership = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  const resourceUserId = req.params.userId || req.params.id;

  // Allow if user is admin or owns the resource
  if (
    req.user.userId === resourceUserId ||
    req.user.role === 'ADMIN' ||
    req.user.role === 'SYS_ADMIN'
  ) {
    return next();
  }

  return res.status(403).json({
    message: 'You do not have permission to access this resource',
  });
};

/**
 * Attach full user object to request
 * Must be used after authenticate middleware
 */
export const attachUser = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const user = await User.findById(req.user.userId).select('-passwordHash');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (!user.isActive) {
      return res.status(403).json({ message: 'Account is deactivated' });
    }

    req.userObject = user;
    next();
  } catch (error) {
    return res.status(500).json({
      message: 'Error fetching user',
      error: error.message,
    });
  }
};
