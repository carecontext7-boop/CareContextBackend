/**
 * AI Routes
 * 
 * Routes for AI-powered features using Gemini API
 */

import express from 'express';
import {
  getAIStatus,
  generateAIText,
  generateMedicalSummary,
  generatePatientEducation,
  analyzeSymptoms,
  generatePatientSummary,
  getPatientSummaries,
  getLatestPatientSummary,
  getSummaryById,
  deleteSummary,
  getDoctorSummaries,
  getMedicineInfo,
} from '../controllers/aiController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = express.Router();

/**
 * Public Routes
 */

// Check AI service status
router.get('/status', getAIStatus);

/**
 * Protected Routes - Require Authentication
 */

// General text generation (for doctors and admins)
router.post(
  '/generate',
  authenticate,
  authorize('DOCTOR', 'ADMIN', 'SYS_ADMIN'),
  generateAIText
);

// Generate medical summary (for doctors and admins)
router.post(
  '/medical-summary',
  authenticate,
  authorize('DOCTOR', 'ADMIN', 'SYS_ADMIN'),
  generateMedicalSummary
);

// Generate patient education content (accessible to all authenticated users)
router.post(
  '/patient-education',
  authenticate,
  generatePatientEducation
);

// Analyze symptoms (accessible to all authenticated users)
router.post(
  '/analyze-symptoms',
  authenticate,
  analyzeSymptoms
);

// Get medicine information (accessible to all authenticated users)
router.post(
  '/medicine-info',
  authenticate,
  getMedicineInfo
);

// Generate patient document summary (for doctors and admins)
router.post(
  '/patient-summary',
  authenticate,
  authorize('DOCTOR', 'ADMIN', 'SYS_ADMIN'),
  generatePatientSummary
);

// Get patient summaries (for doctors and admins)
router.get(
  '/patient-summary/:patientId',
  authenticate,
  authorize('DOCTOR', 'ADMIN', 'SYS_ADMIN'),
  getPatientSummaries
);

// Get latest patient summary (for doctors and admins)
router.get(
  '/patient-summary/:patientId/latest',
  authenticate,
  authorize('DOCTOR', 'ADMIN', 'SYS_ADMIN'),
  getLatestPatientSummary
);

// Get summary by ID (for doctors and admins)
router.get(
  '/summary/:summaryId',
  authenticate,
  authorize('DOCTOR', 'ADMIN', 'SYS_ADMIN'),
  getSummaryById
);

// Delete summary (for doctors and admins)
router.delete(
  '/summary/:summaryId',
  authenticate,
  authorize('DOCTOR', 'ADMIN', 'SYS_ADMIN'),
  deleteSummary
);

// Get doctor's own summaries
router.get(
  '/my-summaries',
  authenticate,
  authorize('DOCTOR', 'ADMIN', 'SYS_ADMIN'),
  getDoctorSummaries
);

export default router;
