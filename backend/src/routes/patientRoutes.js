import express from 'express';
import { createPatient, getPatientBasicInfo } from '../controllers/patientController.js';
import {
  generatePatientAISummary,
  getPatientAISummary,
  getPatientAISummaryHistory,
  deletePatientAISummary,
} from '../controllers/patientAISummaryController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { requireConsent } from '../middleware/consentMiddleware.js';

const router = express.Router();

/**
 * @route   GET /api/patients/:healthId/basic
 * @desc    Get patient basic info by healthId
 * @access  ADMIN, DOCTOR
 */
router.get('/:healthId/basic', authenticate, authorize('ADMIN', 'DOCTOR'), getPatientBasicInfo);

/**
 * @route   POST /api/patients
 * @desc    Create a new patient
 * @access  ADMIN only
 */
router.post('/', authenticate, authorize('ADMIN'), createPatient);

/**
 * AI Summary Routes
 */

/**
 * @route   POST /api/patients/:id/ai-summary
 * @desc    Generate AI summary for patient documents
 * @query   ?force=true to regenerate existing summary
 * @access  DOCTOR (with consent)
 */
router.post(
  '/:id/ai-summary',
  authenticate,
  authorize('DOCTOR'),
  requireConsent(['READ_MEDICAL', 'FULL_ACCESS']),
  generatePatientAISummary
);

/**
 * @route   GET /api/patients/:id/ai-summary
 * @desc    Get latest AI summary for patient
 * @access  DOCTOR (with consent)
 */
router.get(
  '/:id/ai-summary',
  authenticate,
  authorize('DOCTOR'),
  requireConsent(['READ_MEDICAL', 'FULL_ACCESS']),
  getPatientAISummary
);

/**
 * @route   GET /api/patients/:id/ai-summary/history
 * @desc    Get AI summary history for patient
 * @access  DOCTOR (with consent)
 */
router.get(
  '/:id/ai-summary/history',
  authenticate,
  authorize('DOCTOR'),
  requireConsent(['READ_MEDICAL', 'FULL_ACCESS']),
  getPatientAISummaryHistory
);

/**
 * @route   DELETE /api/patients/:id/ai-summary/:summaryId
 * @desc    Delete AI summary
 * @access  DOCTOR (with consent, must be creator)
 */
router.delete(
  '/:id/ai-summary/:summaryId',
  authenticate,
  authorize('DOCTOR'),
  requireConsent(['READ_MEDICAL', 'FULL_ACCESS']),
  deletePatientAISummary
);

export default router;
