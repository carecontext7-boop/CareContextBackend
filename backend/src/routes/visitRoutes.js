import express from 'express';
import { createVisit, getVisitById, getAllVisits } from '../controllers/visitController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = express.Router();

/**
 * @route   POST /api/visits
 * @desc    Create a new visit
 * @access  ADMIN only
 */
router.post('/', authenticate, authorize('ADMIN'), createVisit);

/**
 * @route   GET /api/visits
 * @desc    Get all visits with filtering (DOCTOR sees only their visits, ADMIN sees all)
 * @access  ADMIN or DOCTOR
 * @query   doctorId, startDate, endDate, status, visitType, page, limit
 */
router.get('/', authenticate, getAllVisits);

/**
 * @route   GET /api/visits/:visitId
 * @desc    Get visit by ID (metadata only, no medical data)
 * @access  ADMIN (always) or DOCTOR (only if doctorId matches visit.doctorId)
 */
router.get('/:visitId', authenticate, getVisitById);

export default router;
