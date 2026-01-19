import { ConsentSession } from '../models/index.js';
import { MedicalDocument } from '../models/index.js';

/**
 * Document Consent Guard Middleware
 * 
 * Special consent guard for document access that resolves the patientId
 * from the document itself, rather than from URL parameters.
 * 
 * Flow:
 * 1. Fetch document by ID from params
 * 2. Extract patient ID from document
 * 3. Check consent between doctor and that patient
 * 4. Attach consent to req.consent if valid
 * 
 * This middleware should only run for DOCTOR role users.
 * ADMIN and PATIENT users bypass this check.
 * 
 * @usage
 * router.get('/documents/:documentId/download', 
 *   authenticate, 
 *   documentConsentGuard,
 *   downloadDocument
 * );
 */
export const documentConsentGuard = async (req, res, next) => {
  try {
    // Skip consent check for non-doctor roles
    // ADMIN and PATIENT have different authorization logic
    if (req.user.role !== 'DOCTOR') {
      return next();
    }

    // 1. Get doctor ID from authenticated user
    const doctorId = req.user?._id || req.user?.userId;
    
    if (!doctorId) {
      return res.status(401).json({
        message: 'Authentication required',
        error: 'AUTHENTICATION_REQUIRED',
      });
    }

    // 2. Get document ID from request parameters
    const documentId = req.params.documentId;
    
    if (!documentId) {
      return res.status(400).json({
        message: 'Document ID is required in request parameters',
        error: 'DOCUMENT_ID_REQUIRED',
      });
    }

    // 3. Fetch document to get patient ID
    const document = await MedicalDocument.findById(documentId).select('patient');
    
    if (!document) {
      return res.status(404).json({
        message: 'Document not found',
        error: 'DOCUMENT_NOT_FOUND',
      });
    }

    const patientId = document.patient;

    // 4. Query for active consent
    const now = new Date();
    const consent = await ConsentSession.findOne({
      patient: patientId,
      grantedTo: doctorId,
      status: 'ACTIVE',
      revokedAt: null,
      expiresAt: { $gt: now },
    });

    // 5. If no active consent found, return 403
    if (!consent) {
      return res.status(403).json({
        message: 'No active consent found for accessing this patient\'s documents',
        error: 'NO_ACTIVE_CONSENT',
        patientId: patientId,
      });
    }

    // 6. Attach consent and resolved patient ID to request object
    req.consent = consent;
    req.resolvedPatientId = patientId;

    // 7. Proceed to next middleware
    next();
  } catch (error) {
    console.error('Error in documentConsentGuard middleware:', error);
    return res.status(500).json({
      message: 'Error checking consent for document access',
      error: error.message,
    });
  }
};

export default documentConsentGuard;
