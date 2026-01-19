import { Patient, AuditLog } from '../models/index.js';
import crypto from 'crypto';
import { getPatientTimeline } from '../services/timelineService.js';

/**
 * Generate a unique health ID
 * Format: HID-YYYYMMDD-XXXXX (e.g., HID-20260115-A3B9C)
 */
const generateHealthId = () => {
  const date = new Date();
  const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '');
  const randomStr = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `HID-${dateStr}-${randomStr}`;
};

/**
 * Ensure health ID is unique
 */
const generateUniqueHealthId = async () => {
  let healthId;
  let isUnique = false;
  let attempts = 0;
  const maxAttempts = 10;

  while (!isUnique && attempts < maxAttempts) {
    healthId = generateHealthId();
    const existing = await Patient.findOne({ healthId });
    if (!existing) {
      isUnique = true;
    }
    attempts++;
  }

  if (!isUnique) {
    throw new Error('Failed to generate unique health ID after multiple attempts');
  }

  return healthId;
};

/**
 * Get patient basic info by healthId
 * @route GET /api/patients/:healthId/basic
 * @access ADMIN, DOCTOR
 */
export const getPatientBasicInfo = async (req, res) => {
  try {
    const { healthId } = req.params;

    // Find patient by healthId
    const patient = await Patient.findOne({ healthId }).select('name phone healthId');

    if (!patient) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    // Return only basic info
    res.status(200).json({
      patient: {
        healthId: patient.healthId,
        name: patient.name,
        phone: patient.phone,
      },
    });
  } catch (error) {
    console.error('Error fetching patient:', error);
    res.status(500).json({
      message: 'Error fetching patient',
      error: error.message,
    });
  }
};

/**
 * Create a new patient
 * @route POST /api/patients
 * @access ADMIN only
 */
export const createPatient = async (req, res) => {
  try {
    const { name, phone, registrationMode } = req.body;

    // Validation
    if (!name) {
      return res.status(400).json({ message: 'Name is required' });
    }

    if (!registrationMode) {
      return res.status(400).json({ message: 'Registration mode is required' });
    }

    if (!['SELF', 'ASSISTED', 'TEMPORARY'].includes(registrationMode)) {
      return res.status(400).json({ 
        message: 'Invalid registration mode. Must be SELF, ASSISTED, or TEMPORARY' 
      });
    }

    // Generate unique health ID
    const healthId = await generateUniqueHealthId();

    // Create new patient
    const patient = new Patient({
      healthId,
      name,
      phone: phone || undefined,
      createdBy: req.user.userId,
      registrationMode,
    });

    await patient.save();

    // Create audit log entry
    await AuditLog.createLog({
      actorId: req.user.userId,
      actionType: 'CREATE_PATIENT',
      targetId: patient._id,
      targetType: 'Patient',
      metadata: {
        healthId: patient.healthId,
        name: patient.name,
        registrationMode: patient.registrationMode,
      },
      ipAddress: req.ip || req.connection.remoteAddress,
      userAgent: req.headers['user-agent'],
    });

    // Return basic info
    res.status(201).json({
      message: 'Patient created successfully',
      patient: {
        id: patient._id,
        healthId: patient.healthId,
        name: patient.name,
        phone: patient.phone,
        registrationMode: patient.registrationMode,
        claimed: patient.claimed,
        isActive: patient.isActive,
        createdAt: patient.createdAt,
      },
    });
  } catch (error) {
    console.error('Error creating patient:', error);
    res.status(500).json({ 
      message: 'Error creating patient', 
      error: error.message 
    });
  }
};

/**
 * Get patient's own timeline
 * @route GET /api/patient/me/timeline
 * @access PATIENT only (authenticated user with PATIENT role)
 * 
 * Note: This controller resolves the patient from req.user.patientProfile.
 * No consent check is needed since patients can always view their own data.
 */
export const getMyTimeline = async (req, res) => {
  try {
    // Resolve patient ID from authenticated user
    const patientId = req.user.patientProfile;

    if (!patientId) {
      return res.status(400).json({
        message: 'Patient profile not found for this user',
        error: 'NO_PATIENT_PROFILE',
      });
    }

    // Verify patient exists
    const patient = await Patient.findById(patientId);
    if (!patient) {
      return res.status(404).json({
        message: 'Patient profile not found',
        error: 'PATIENT_NOT_FOUND',
      });
    }

    // Extract query parameters for filtering and pagination
    const {
      startDate,
      endDate,
      types,
      limit,
      offset,
      populateRefs = false,
    } = req.query;

    // Parse types if provided
    const typeArray = types ? types.split(',').map((t) => t.trim()) : null;

    // Call timeline service to get merged timeline (no consent check needed)
    const result = await getPatientTimeline(patientId, {
      startDate,
      endDate,
      types: typeArray,
      limit: limit ? parseInt(limit, 10) : null,
      offset: offset ? parseInt(offset, 10) : 0,
      populateRefs: populateRefs === 'true',
    });

    // Return timeline result
    res.status(200).json(result);
  } catch (error) {
    console.error('Error fetching patient timeline:', error);
    res.status(500).json({
      message: 'Error fetching timeline',
      error: error.message,
    });
  }
};
