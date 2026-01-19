import express from 'express';
import {
  login,
  logout,
  logoutAll,
  refresh,
  verifyCurrentToken,
  getUserSessions,
  revokeSessionById,
} from '../controllers/sessionController.js';

const router = express.Router();

/**
 * @route   POST /api/auth/login
 * @desc    Login user and create session
 * @access  Public
 */
router.post('/login', login);

/**
 * @route   POST /api/auth/logout
 * @desc    Logout user (revoke current session)
 * @access  Protected
 */
router.post('/logout', logout);

/**
 * @route   POST /api/auth/logout-all
 * @desc    Logout from all devices (revoke all sessions)
 * @access  Protected
 */
router.post('/logout-all', logoutAll);

/**
 * @route   POST /api/auth/refresh
 * @desc    Refresh JWT token
 * @access  Protected
 */
router.post('/refresh', refresh);

/**
 * @route   GET /api/auth/verify
 * @desc    Verify current token validity
 * @access  Protected
 */
router.get('/verify', verifyCurrentToken);

/**
 * @route   GET /api/auth/sessions
 * @desc    Get all active sessions for current user
 * @access  Protected
 */
router.get('/sessions', getUserSessions);

/**
 * @route   DELETE /api/auth/sessions/:sessionId
 * @desc    Revoke a specific session
 * @access  Protected
 */
router.delete('/sessions/:sessionId', revokeSessionById);

export default router;
