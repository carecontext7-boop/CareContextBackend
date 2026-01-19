import express from 'express';
import {
  getPatientTimelineController,
  getVisitTimelineController,
  getTimelineStatsController,
  searchTimelineController,
} from '../controllers/timelineController.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

/**
 * @route   GET /api/timeline/patient/:patientId
 * @desc    Get patient timeline (visits + documents merged and sorted)
 * @access  ADMIN, DOCTOR (if assigned to patient), PATIENT (if own timeline)
 * @query   startDate, endDate, types (comma-separated: VISIT,DOCUMENT), limit, offset, populateRefs
 */
router.get('/patient/:patientId', authenticate, getPatientTimelineController);

/**
 * @route   GET /api/timeline/patient/:patientId/stats
 * @desc    Get timeline statistics for a patient
 * @access  ADMIN, DOCTOR (if assigned to patient), PATIENT (if own timeline)
 * @query   startDate, endDate
 */
router.get(
  '/patient/:patientId/stats',
  authenticate,
  getTimelineStatsController
);

/**
 * @route   GET /api/timeline/patient/:patientId/search
 * @desc    Search timeline with filters
 * @access  ADMIN, DOCTOR (if assigned to patient), PATIENT (if own timeline)
 * @query   documentType, visitType, status, locked, source, startDate, endDate, limit, offset
 */
router.get(
  '/patient/:patientId/search',
  authenticate,
  searchTimelineController
);

/**
 * @route   GET /api/timeline/visit/:visitId
 * @desc    Get visit timeline (visit + associated documents)
 * @access  ADMIN, DOCTOR (if assigned to visit)
 * @query   populateRefs
 */
router.get('/visit/:visitId', authenticate, getVisitTimelineController);

export default router;
