import express from 'express';
import {
  createConsent,
  listConsentsForPatient,
  listConsentsForDoctor,
  revokeConsent,
  getConsentById,
} from '../controllers/consentController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { authenticatePatient } from '../middleware/patientAuth.js';

const router = express.Router();

/**
 * PATIENT ROUTES - Patients control their consent
 */

/**
 * @route   POST /api/consents
 * @desc    Patient creates consent to grant doctor access
 * @access  Private - PATIENT only
 * @body    { grantedToEmail, scopes, purpose, durationDays }
 */
router.post(
  '/',
  authenticatePatient,  // Patient authentication required
  createConsent
);

/**
 * @route   GET /api/consents/my-consents
 * @desc    Patient views their own consents (granted by them)
 * @access  Private - PATIENT only
 * @query   { status?, page?, limit? }
 */
router.get(
  '/my-consents',
  authenticatePatient,
  listConsentsForPatient
);

/**
 * @route   GET /api/consents/:id
 * @desc    Get specific consent by ID
 * @access  Private - PATIENT (owns consent) or DOCTOR (grantee)
 */
router.get(
  '/:id',
  authenticatePatient,  // Will be enhanced to support both patient and doctor tokens
  getConsentById
);

/**
 * @route   POST /api/consents/:id/revoke
 * @desc    Patient revokes consent (removes doctor's access)
 * @access  Private - PATIENT only (who created the consent)
 * @body    { reason? }
 */
router.post(
  '/:id/revoke',
  authenticatePatient,
  revokeConsent
);

/**
 * DOCTOR ROUTES - Doctors view consents granted to them
 */

/**
 * @route   GET /api/consents/granted-to-me
 * @desc    Doctor views consents granted to them by patients
 * @access  Private - DOCTOR, ADMIN
 * @query   { patientHealthId?, status?, page?, limit? }
 */
router.get(
  '/granted-to-me',
  authenticate,
  authorize('DOCTOR', 'ADMIN', 'SYS_ADMIN'),
  listConsentsForDoctor
);

export default router;
