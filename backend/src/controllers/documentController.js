import { MedicalDocument, Patient, Visit } from '../models/index.js';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import { extractTextFromPDF, isPDF } from '../utils/pdfExtractor.js';

/**
 * ⚠️ IMPORTANT: MedicalDocument Controller - Immutable Records
 * 
 * Medical documents are WRITE-ONCE, READ-ONLY after creation.
 * 
 * NO UPDATE OPERATIONS:
 * - No updateDocument() method
 * - No patchDocument() method
 * - No modifyDocument() method
 * 
 * NO DELETE OPERATIONS:
 * - No deleteDocument() method
 * - No removeDocument() method
 * 
 * This ensures medical record integrity and compliance with healthcare regulations.
 * Once a document is uploaded, it becomes part of the permanent medical record.
 */

// Get __dirname equivalent in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Generate unique storage key for file
 * @param {string} patientId - Patient ID
 * @param {string} originalName - Original filename
 * @returns {string} Storage key
 */
const generateStorageKey = (patientId, originalName) => {
  const timestamp = Date.now();
  const randomString = crypto.randomBytes(8).toString('hex');
  const ext = path.extname(originalName);
  return `documents/${patientId}/${timestamp}-${randomString}${ext}`;
};

/**
 * Determine uploader role based on user role
 * @param {string} userRole - User's role from req.user.role
 * @returns {string} 'User' or 'Patient'
 */
const determineUploaderRole = (userRole) => {
  // Map user roles to uploader roles
  if (userRole === 'PATIENT') {
    return 'Patient';
  }
  // DOCTOR, ADMIN, SYS_ADMIN all map to 'User'
  return 'User';
};

/**
 * Determine document source based on uploader role
 * @param {string} uploaderRole - Uploader role ('User' or 'Patient')
 * @returns {string} Document source
 */
const determineSource = (uploaderRole) => {
  if (uploaderRole === 'Patient') {
    return 'UPLOAD'; // Patients upload documents
  }
  // Healthcare staff (Users) typically scan or upload
  return 'UPLOAD';
};

/**
 * Upload document
 * @route POST /api/documents/upload
 * @access ADMIN, DOCTOR, PATIENT (authenticated users)
 */
export const uploadDocument = async (req, res) => {
  try {
    // Check if file was uploaded
    if (!req.file) {
      return res.status(400).json({
        message: 'No file uploaded',
        error: 'FILE_REQUIRED',
      });
    }

    // Extract form data
    const { patientId, visitId, type } = req.body;

    // Validation
    if (!patientId) {
      // Clean up uploaded file
      if (req.file.path) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(400).json({
        message: 'Patient ID is required',
        error: 'PATIENT_ID_REQUIRED',
      });
    }

    if (!type) {
      // Clean up uploaded file
      if (req.file.path) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(400).json({
        message: 'Document type is required',
        error: 'TYPE_REQUIRED',
      });
    }

    // Validate document type
    const validTypes = [
      'LAB_REPORT',
      'PRESCRIPTION',
      'IMAGING',
      'CONSENT_FORM',
      'MEDICAL_CERTIFICATE',
      'DISCHARGE_SUMMARY',
      'OTHER',
    ];

    if (!validTypes.includes(type)) {
      // Clean up uploaded file
      if (req.file.path) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(400).json({
        message: `Invalid document type. Must be one of: ${validTypes.join(', ')}`,
        error: 'INVALID_TYPE',
      });
    }

    // Verify patient exists
    const patient = await Patient.findById(patientId);
    if (!patient) {
      // Clean up uploaded file
      if (req.file.path) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(404).json({
        message: 'Patient not found',
        error: 'PATIENT_NOT_FOUND',
      });
    }

    // Verify visit exists if provided
    if (visitId) {
      const visit = await Visit.findById(visitId);
      if (!visit) {
        // Clean up uploaded file
        if (req.file.path) {
          fs.unlinkSync(req.file.path);
        }
        return res.status(404).json({
          message: 'Visit not found',
          error: 'VISIT_NOT_FOUND',
        });
      }

      // Verify visit belongs to patient
      if (visit.patientId.toString() !== patientId) {
        // Clean up uploaded file
        if (req.file.path) {
          fs.unlinkSync(req.file.path);
        }
        return res.status(400).json({
          message: 'Visit does not belong to the specified patient',
          error: 'VISIT_PATIENT_MISMATCH',
        });
      }
    }

    // Determine uploader role and source
    const uploaderRole = determineUploaderRole(req.user.role);
    const source = determineSource(uploaderRole);

    // Determine uploader ID based on role
    let uploadedBy;
    if (uploaderRole === 'Patient') {
      // For PATIENT role, use patientProfile
      uploadedBy = req.user.patientProfile;
      if (!uploadedBy) {
        // Clean up uploaded file
        if (req.file.path) {
          fs.unlinkSync(req.file.path);
        }
        return res.status(400).json({
          message: 'Patient profile not found for user',
          error: 'NO_PATIENT_PROFILE',
        });
      }
    } else {
      // For User roles (DOCTOR, ADMIN, etc.)
      uploadedBy = req.user.userId;
    }

    // Generate storage key
    // For local storage, we use the multer filename
    // In production, this would be moved to S3 with the generated key
    const storageKey = req.file.filename;

    // Determine if document should be locked
    // PRESCRIPTION documents are automatically locked
    const locked = type === 'PRESCRIPTION';

    // Create file metadata
    const fileMeta = {
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
      encoding: req.file.encoding,
      extension: path.extname(req.file.originalname).substring(1).toLowerCase(),
    };

    // Extract text from PDF if applicable
    let extractedText = null;
    let textExtracted = false;

    if (req.file.mimetype === 'application/pdf' && req.file.path) {
      try {
        console.log(`Extracting text from PDF: ${req.file.originalname}`);
        const fileBuffer = fs.readFileSync(req.file.path);
        
        // Verify it's a valid PDF
        if (isPDF(fileBuffer)) {
          extractedText = await extractTextFromPDF(fileBuffer);
          // Ensure textExtracted is always a boolean
          textExtracted = !!(extractedText && extractedText.length > 0);
          
          if (textExtracted) {
            console.log(`Successfully extracted ${extractedText.length} characters from PDF`);
          } else {
            console.log('PDF text extraction returned empty result');
          }
        } else {
          console.warn('File has PDF mime type but invalid PDF header');
        }
      } catch (extractError) {
        // Log error but continue - text extraction is optional
        console.error('Error extracting text from PDF:', extractError.message);
        extractedText = null;
        textExtracted = false;
      }
    }

    // Create document record
    const document = new MedicalDocument({
      patient: patientId,
      visit: visitId || null,
      uploadedBy,
      uploaderRole,
      type,
      source,
      fileMeta,
      storageKey,
      locked,
      extractedText,
      textExtracted,
    });

    await document.save();

    // In a production system, you would:
    // 1. Move file to permanent storage (S3, cloud storage, etc.)
    // 2. Update storageKey with actual storage location
    // 3. Delete temporary file
    // For now, we'll keep the file in the uploads directory

    // Return success response
    res.status(201).json({
      success: true,
      message: 'Document uploaded successfully',
      document: {
        id: document._id,
        patientId: document.patient,
        visitId: document.visit,
        type: document.type,
        source: document.source,
        locked: document.locked,
        uploadedBy: document.uploadedBy,
        uploaderRole: document.uploaderRole,
        fileMeta: document.fileMeta,
        storageKey: document.storageKey,
        textExtracted: document.textExtracted,
        extractedTextLength: document.extractedText ? document.extractedText.length : 0,
        createdAt: document.createdAt,
      },
    });
  } catch (error) {
    console.error('Error uploading document:', error);

    // Clean up uploaded file on error
    if (req.file && req.file.path) {
      try {
        fs.unlinkSync(req.file.path);
      } catch (unlinkError) {
        console.error('Error deleting file:', unlinkError);
      }
    }

    res.status(500).json({
      message: 'Error uploading document',
      error: error.message,
    });
  }
};

/**
 * Get document by ID
 * @route GET /api/documents/:documentId
 * @access ADMIN, DOCTOR (with consent), PATIENT (own documents)
 * 
 * This returns document metadata only, not the file itself.
 * Use GET /api/documents/:documentId/download to get the actual file.
 */
export const getDocument = async (req, res) => {
  try {
    const { documentId } = req.params;

    const document = await MedicalDocument.findById(documentId)
      .populate('patient', 'healthId name')
      .populate('visit', 'visitType status')
      .populate('uploadedBy');

    if (!document) {
      return res.status(404).json({
        message: 'Document not found',
        error: 'DOCUMENT_NOT_FOUND',
      });
    }

    // Authorization check
    const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'SYS_ADMIN';
    const isPatientOwner =
      req.user.role === 'PATIENT' &&
      req.user.patientProfile?.toString() === document.patient._id.toString();
    
    // For doctors, consent should be checked by middleware
    const isDoctorWithConsent = req.user.role === 'DOCTOR' && req.consent;
    // console.log(req.user);
    // console.log(req.consent);

    if (!isAdmin && !isPatientOwner && !isDoctorWithConsent) {
      return res.status(403).json({
        message: 'Access denied',
        error: 'INSUFFICIENT_PERMISSIONS',
      });
    }

    res.status(200).json({
      success: true,
      document: {
        id: document._id,
        patient: {
          id: document.patient._id,
          healthId: document.patient.healthId,
          name: document.patient.name,
        },
        visit: document.visit
          ? {
              id: document.visit._id,
              visitType: document.visit.visitType,
              status: document.visit.status,
            }
          : null,
        type: document.type,
        source: document.source,
        locked: document.locked,
        uploadedBy: document.uploadedBy,
        uploaderRole: document.uploaderRole,
        fileMeta: document.fileMeta,
        storageKey: document.storageKey,
        createdAt: document.createdAt,
        updatedAt: document.updatedAt,
      },
    });
  } catch (error) {
    console.error('Error fetching document:', error);
    res.status(500).json({
      message: 'Error fetching document',
      error: error.message,
    });
  }
};

/**
 * Download document file
 * @route GET /api/documents/:documentId/download
 * @access ADMIN (always), DOCTOR (with consent), PATIENT (own documents only)
 * 
 * Authorization Logic:
 * - ADMIN/SYS_ADMIN: Full access to all documents
 * - DOCTOR: Requires active consent with patient (enforced by consentGuard middleware)
 * - PATIENT: Can only download their own documents
 */
export const downloadDocument = async (req, res) => {
  try {
    const { documentId } = req.params;

    // Fetch document
    const document = await MedicalDocument.findById(documentId);

    if (!document) {
      return res.status(404).json({
        message: 'Document not found',
        error: 'DOCUMENT_NOT_FOUND',
      });
    }

    // Authorization Logic
    const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'SYS_ADMIN';
    
    // PATIENT: Can only access own documents
    const isPatientOwner =
      req.user.role === 'PATIENT' &&
      req.user.patientProfile?.toString() === document.patient.toString();

    // DOCTOR: Must have consent (checked by middleware)
    // If req.consent exists, it means consentGuard passed
    const isDoctorWithConsent = req.user.role === 'DOCTOR' && req.consent;

    // Authorization check
    if (!isAdmin && !isPatientOwner && !isDoctorWithConsent) {
      return res.status(403).json({
        message: 'Access denied. Insufficient permissions to download this document.',
        error: 'INSUFFICIENT_PERMISSIONS',
      });
    }

    // Build file path from storageKey
    // In production, this would fetch from S3/cloud storage
    const uploadsDir = path.join(__dirname, '../../uploads');
    
    // The storageKey is the intended path, but we need to use the actual file path
    // For now, we store the actual multer filename in storageKey
    // In production, this should be the actual S3/cloud storage path
    const filePath = path.join(uploadsDir, document.storageKey);

    // Check if file exists
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        message: 'File not found on storage',
        error: 'FILE_NOT_FOUND',
      });
    }

    // Set headers for file download
    res.setHeader('Content-Type', document.fileMeta.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${document.fileMeta.originalName}"`
    );
    res.setHeader('Content-Length', document.fileMeta.size);
    
    // Additional security headers
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-cache, no-store, must-revalidate');
    
    // Stream file to response
    const fileStream = fs.createReadStream(filePath);
    
    fileStream.on('error', (error) => {
      console.error('Error streaming file:', error);
      if (!res.headersSent) {
        res.status(500).json({
          message: 'Error streaming file',
          error: error.message,
        });
      }
    });

    fileStream.pipe(res);
  } catch (error) {
    console.error('Error downloading document:', error);
    res.status(500).json({
      message: 'Error downloading document',
      error: error.message,
    });
  }
};

export default {
  uploadDocument,
  getDocument,
  downloadDocument,
};
