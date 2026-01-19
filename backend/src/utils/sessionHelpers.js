import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { Session } from '../models/index.js';

/**
 * Generate a unique JWT ID
 * @returns {string} Unique JWT ID
 */
export const generateJwtId = () => {
  return uuidv4();
};

/**
 * Create a JWT token with session tracking
 * @param {Object} user - User object
 * @param {string} jwtId - Unique JWT ID
 * @param {number} expiresIn - Expiration time in seconds (default: 24 hours)
 * @returns {string} JWT token
 */
export const createToken = (user, jwtId, expiresIn = 24 * 60 * 60) => {
  const payload = {
    userId: user._id,
    email: user.email,
    role: user.role,
    jwtId,
  };

  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn,
    issuer: 'healthcare-api',
    audience: 'healthcare-app',
  });
};

/**
 * Create a new session and JWT token
 * @param {Object} user - User object
 * @param {Object} options - Additional options (ipAddress, userAgent, deviceInfo, expiresIn)
 * @returns {Promise<Object>} Object containing token and session
 */
export const createSession = async (user, options = {}) => {
  const {
    ipAddress = null,
    userAgent = null,
    deviceInfo = null,
    expiresIn = 24 * 60 * 60, // 24 hours in seconds
  } = options;

  // Generate unique JWT ID
  const jwtId = generateJwtId();

  // Calculate expiration date
  const expiresAt = new Date();
  expiresAt.setSeconds(expiresAt.getSeconds() + expiresIn);

  // Create session record
  const session = new Session({
    userId: user._id,
    jwtId,
    expiresAt,
    ipAddress,
    userAgent,
    deviceInfo,
  });

  await session.save();

  // Create JWT token
  const token = createToken(user, jwtId, expiresIn);

  return {
    token,
    session,
    expiresAt,
  };
};

/**
 * Verify JWT token and check session validity
 * @param {string} token - JWT token
 * @returns {Promise<Object>} Decoded token payload if valid
 */
export const verifyToken = async (token) => {
  try {
    // Verify JWT signature and expiration
    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      issuer: 'healthcare-api',
      audience: 'healthcare-app',
    });

    // Check if session exists and is valid
    const session = await Session.findByJwtId(decoded.jwtId);

    if (!session) {
      throw new Error('Session not found');
    }

    if (session.revoked) {
      throw new Error('Session has been revoked');
    }

    if (session.isExpired) {
      throw new Error('Session has expired');
    }

    return {
      decoded,
      session,
    };
  } catch (error) {
    throw error;
  }
};

/**
 * Revoke a session by JWT ID
 * @param {string} jwtId - JWT ID to revoke
 * @returns {Promise<Object>} Revoked session
 */
export const revokeSession = async (jwtId) => {
  return await Session.revokeSession(jwtId);
};

/**
 * Revoke all sessions for a user
 * @param {string} userId - User ID
 * @returns {Promise<Object>} Update result
 */
export const revokeAllUserSessions = async (userId) => {
  return await Session.revokeAllUserSessions(userId);
};

/**
 * Get all active sessions for a user
 * @param {string} userId - User ID
 * @returns {Promise<Array>} Array of active sessions
 */
export const getActiveSessions = async (userId) => {
  return await Session.findActiveSessions(userId);
};

/**
 * Refresh a session (create new token with same or updated expiration)
 * @param {string} oldJwtId - Current JWT ID
 * @param {Object} user - User object
 * @param {Object} options - Additional options
 * @returns {Promise<Object>} New token and session
 */
export const refreshSession = async (oldJwtId, user, options = {}) => {
  // Revoke old session
  await revokeSession(oldJwtId);

  // Create new session
  return await createSession(user, options);
};

/**
 * Clean up expired and old revoked sessions
 * @returns {Promise<Object>} Cleanup statistics
 */
export const cleanupSessions = async () => {
  const expiredCount = await Session.cleanupExpiredSessions();
  const revokedCount = await Session.cleanupRevokedSessions(30); // 30 days old

  return {
    expiredDeleted: expiredCount,
    revokedDeleted: revokedCount,
    totalDeleted: expiredCount + revokedCount,
  };
};

/**
 * Extract token from Authorization header
 * @param {string} authHeader - Authorization header value
 * @returns {string|null} Token or null
 */
export const extractTokenFromHeader = (authHeader) => {
  if (!authHeader) return null;
  
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return null;
  }
  
  return parts[1];
};

/**
 * Parse user agent string to extract device info
 * @param {string} userAgent - User agent string
 * @returns {string} Simplified device info
 */
export const parseUserAgent = (userAgent) => {
  if (!userAgent) return 'Unknown';
  
  // Simple parsing - you can use a library like 'ua-parser-js' for more detailed parsing
  if (userAgent.includes('Mobile')) return 'Mobile';
  if (userAgent.includes('Tablet')) return 'Tablet';
  return 'Desktop';
};
