import { User, Session } from '../models/index.js';
import { comparePassword } from '../utils/userHelpers.js';
import {
  createSession,
  verifyToken,
  revokeSession,
  revokeAllUserSessions,
  getActiveSessions,
  refreshSession,
  extractTokenFromHeader,
  parseUserAgent,
} from '../utils/sessionHelpers.js';

/**
 * User login - creates session and returns JWT
 * @route POST /api/auth/login
 */
export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validate input
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    // Find user and include password
    const user = await User.findOne({ email }).select('+passwordHash');

    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    // Check if user is active
    if (!user.isActive) {
      return res.status(403).json({ message: 'Account is deactivated' });
    }

    // Verify password
    const isPasswordValid = await comparePassword(password, user.passwordHash);

    if (!isPasswordValid) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    // If user is a PATIENT, check if patient profile is claimed
    if (user.role === 'PATIENT') {
      if (!user.patientProfile) {
        return res.status(403).json({
          message: 'Patient profile not linked',
          code: 'PROFILE_NOT_LINKED',
        });
      }

      // Populate patient profile to check claimed status
      const Patient = (await import('../models/index.js')).Patient;
      const patientProfile = await Patient.findById(user.patientProfile);

      if (!patientProfile) {
        return res.status(403).json({
          message: 'Patient profile not found',
          code: 'PROFILE_NOT_FOUND',
        });
      }

      if (!patientProfile.claimed) {
        return res.status(403).json({
          message: 'Patient profile has not been claimed. Please complete the claim process.',
          code: 'PROFILE_NOT_CLAIMED',
          healthId: patientProfile.healthId,
        });
      }
    }

    // Extract request metadata
    const ipAddress = req.ip || req.connection.remoteAddress;
    const userAgent = req.headers['user-agent'];
    const deviceInfo = parseUserAgent(userAgent);

    // Create session and token
    const { token, session, expiresAt } = await createSession(user, {
      ipAddress,
      userAgent,
      deviceInfo,
      expiresIn: 24 * 60 * 60, // 24 hours
    });

    // Remove password from user object
    const userResponse = user.toObject();
    delete userResponse.passwordHash;

    res.status(200).json({
      message: 'Login successful',
      token,
      expiresAt,
      user: userResponse,
      sessionId: session._id,
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Error during login', error: error.message });
  }
};

/**
 * User logout - revokes current session
 * @route POST /api/auth/logout
 */
export const logout = async (req, res) => {
  try {
    const token = extractTokenFromHeader(req.headers.authorization);

    if (!token) {
      return res.status(400).json({ message: 'No token provided' });
    }

    const { decoded } = await verifyToken(token);
    await revokeSession(decoded.jwtId);

    res.status(200).json({ message: 'Logout successful' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ message: 'Error during logout', error: error.message });
  }
};

/**
 * Logout from all devices - revokes all user sessions
 * @route POST /api/auth/logout-all
 */
export const logoutAll = async (req, res) => {
  try {
    const token = extractTokenFromHeader(req.headers.authorization);

    if (!token) {
      return res.status(400).json({ message: 'No token provided' });
    }

    const { decoded } = await verifyToken(token);
    const result = await revokeAllUserSessions(decoded.userId);

    res.status(200).json({
      message: 'Logged out from all devices',
      sessionsRevoked: result.modifiedCount,
    });
  } catch (error) {
    console.error('Logout all error:', error);
    res.status(500).json({ message: 'Error during logout', error: error.message });
  }
};

/**
 * Refresh token - creates new session and revokes old one
 * @route POST /api/auth/refresh
 */
export const refresh = async (req, res) => {
  try {
    const token = extractTokenFromHeader(req.headers.authorization);

    if (!token) {
      return res.status(400).json({ message: 'No token provided' });
    }

    const { decoded } = await verifyToken(token);

    // Get user
    const user = await User.findById(decoded.userId);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (!user.isActive) {
      return res.status(403).json({ message: 'Account is deactivated' });
    }

    // Extract request metadata
    const ipAddress = req.ip || req.connection.remoteAddress;
    const userAgent = req.headers['user-agent'];
    const deviceInfo = parseUserAgent(userAgent);

    // Refresh session
    const {
      token: newToken,
      session: newSession,
      expiresAt,
    } = await refreshSession(decoded.jwtId, user, {
      ipAddress,
      userAgent,
      deviceInfo,
      expiresIn: 24 * 60 * 60, // 24 hours
    });

    res.status(200).json({
      message: 'Token refreshed successfully',
      token: newToken,
      expiresAt,
      sessionId: newSession._id,
    });
  } catch (error) {
    console.error('Refresh error:', error);
    res.status(401).json({ message: 'Invalid or expired token', error: error.message });
  }
};

/**
 * Verify current token
 * @route GET /api/auth/verify
 */
export const verifyCurrentToken = async (req, res) => {
  try {
    const token = extractTokenFromHeader(req.headers.authorization);

    if (!token) {
      return res.status(400).json({ message: 'No token provided' });
    }

    const { decoded, session } = await verifyToken(token);

    res.status(200).json({
      valid: true,
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role,
      expiresAt: session.expiresAt,
    });
  } catch (error) {
    res.status(401).json({
      valid: false,
      message: error.message,
    });
  }
};

/**
 * Get all active sessions for current user
 * @route GET /api/auth/sessions
 */
export const getUserSessions = async (req, res) => {
  try {
    const token = extractTokenFromHeader(req.headers.authorization);

    if (!token) {
      return res.status(400).json({ message: 'No token provided' });
    }

    const { decoded } = await verifyToken(token);
    const sessions = await getActiveSessions(decoded.userId);

    res.status(200).json({
      count: sessions.length,
      sessions: sessions.map((s) => ({
        id: s._id,
        createdAt: s.createdAt,
        expiresAt: s.expiresAt,
        deviceInfo: s.deviceInfo,
        ipAddress: s.ipAddress,
        isCurrent: s.jwtId === decoded.jwtId,
      })),
    });
  } catch (error) {
    console.error('Get sessions error:', error);
    res.status(500).json({ message: 'Error fetching sessions', error: error.message });
  }
};

/**
 * Revoke a specific session by ID
 * @route DELETE /api/auth/sessions/:sessionId
 */
export const revokeSessionById = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const token = extractTokenFromHeader(req.headers.authorization);

    if (!token) {
      return res.status(400).json({ message: 'No token provided' });
    }

    const { decoded } = await verifyToken(token);

    // Find the session
    const session = await Session.findById(sessionId);

    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }

    // Verify the session belongs to the user
    if (session.userId.toString() !== decoded.userId) {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    // Revoke the session
    await session.revoke();

    res.status(200).json({ message: 'Session revoked successfully' });
  } catch (error) {
    console.error('Revoke session error:', error);
    res.status(500).json({ message: 'Error revoking session', error: error.message });
  }
};
