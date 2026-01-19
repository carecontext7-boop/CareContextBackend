import express from 'express';
import { getMyTimeline } from '../controllers/patientController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = express.Router();

/**
 * @route   GET /api/patient/me/timeline
 * @desc    Get authenticated patient's own timeline (merged visits and documents)
 * @access  PATIENT only (no consent check needed - patients can always view their own data)
 * @query   startDate, endDate, types (comma-separated: VISIT,DOCUMENT), limit, offset, populateRefs
 */
router.get('/me/timeline', authenticate, authorize('PATIENT'), getMyTimeline);

export default router;
