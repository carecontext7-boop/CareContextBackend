import express from 'express';
import { getPatientOverview, getPatientTimelineForDoctor } from '../controllers/doctorController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { consentGuard } from '../middleware/consentGuard.js';

const router = express.Router();

/**
 * @route   GET /api/doctor/patient/:patientId/overview
 * @desc    Get patient overview (requires active consent)
 * @access  DOCTOR only with valid consent
 */
router.get(
  '/patient/:patientId/overview',
  authenticate,
  authorize('DOCTOR'),
  consentGuard,
  getPatientOverview
);

/**
 * @route   GET /api/doctor/patient/:patientId/timeline
 * @desc    Get patient timeline - merged visits and documents (requires active consent)
 * @access  DOCTOR only with valid consent
 * @query   startDate, endDate, types (comma-separated: VISIT,DOCUMENT), limit, offset, populateRefs
 */
router.get(
  '/patient/:patientId/timeline',
  authenticate,
  authorize('DOCTOR'),
  consentGuard,
  getPatientTimelineForDoctor
);

export default router;
