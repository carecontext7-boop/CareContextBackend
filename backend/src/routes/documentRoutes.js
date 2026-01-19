import express from 'express';
import { uploadDocument, getDocument, downloadDocument } from '../controllers/documentController.js';
import { authenticate } from '../middleware/auth.js';
import { documentConsentGuard } from '../middleware/documentConsentGuard.js';
import upload from '../middleware/upload.js';

/**
 * ⚠️ MEDICAL DOCUMENT ROUTES - IMMUTABLE RECORDS
 * 
 * Medical documents follow WRITE-ONCE, READ-ONLY principles.
 * 
 * ALLOWED OPERATIONS:
 * - POST /upload - Create new document
 * - GET /:documentId - Read document metadata
 * - GET /:documentId/download - Download document file (with consent checks)
 * 
 * BLOCKED OPERATIONS (Not Implemented):
 * - PUT /:documentId - Update not allowed
 * - PATCH /:documentId - Partial update not allowed
 * - DELETE /:documentId - Delete not allowed
 * 
 * This ensures medical record integrity and regulatory compliance.
 */

const router = express.Router();

/**
 * @route   POST /api/documents/upload
 * @desc    Upload a medical document
 * @access  ADMIN, DOCTOR, PATIENT (authenticated users)
 * @body    multipart/form-data
 *          - file: The document file to upload (required)
 *          - patientId: Patient ID (required)
 *          - visitId: Visit ID (optional)
 *          - type: Document type enum (required)
 */
router.post(
  '/upload',
  authenticate,
  upload.single('file'),
  uploadDocument
);

/**
 * @route   GET /api/documents/:documentId
 * @desc    Get document metadata by ID
 * @access  ADMIN, DOCTOR (with consent), PATIENT (own documents)
 * 
 * Authorization:
 * - ADMIN/SYS_ADMIN: Can access any document
 * - DOCTOR: Requires active consent with patient (enforced by documentConsentGuard)
 * - PATIENT: Can only access their own documents
 * 
 * The documentConsentGuard middleware:
 * - Resolves document by ID
 * - Extracts patient ID from document
 * - Checks consent for DOCTOR role only
 * - Passes through for ADMIN and PATIENT (checked in controller)
 */
router.get('/:documentId', authenticate, documentConsentGuard, getDocument);

/**
 * @route   GET /api/documents/:documentId/download
 * @desc    Download document file securely
 * @access  ADMIN (always), DOCTOR (with consent), PATIENT (own documents only)
 * 
 * Authorization:
 * - ADMIN/SYS_ADMIN: Can download any document
 * - DOCTOR: Requires active consent with patient (enforced by documentConsentGuard)
 * - PATIENT: Can only download their own documents
 * 
 * The documentConsentGuard middleware:
 * - Resolves document by ID
 * - Extracts patient ID from document
 * - Checks consent for DOCTOR role only
 * - Passes through for ADMIN and PATIENT (checked in controller)
 */
router.get(
  '/:documentId/download',
  authenticate,
  documentConsentGuard,
  downloadDocument
);

export default router;
