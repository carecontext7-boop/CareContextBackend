import { Patient } from '../models/index.js';
import { getPatientTimeline } from '../services/timelineService.js';

/**
 * Get patient overview
 * @route GET /api/doctor/patient/:patientId/overview
 * @access DOCTOR only with valid consent
 * 
 * Note: This controller assumes consent has already been validated by consentGuard middleware.
 * The consent object is available in req.consent if needed.
 */
export const getPatientOverview = async (req, res) => {
  try {
    // Extract patientId from params (consent already validated by consentGuard)
    const { patientId } = req.params;

    // Fetch patient profile
    const patient = await Patient.findById(patientId).select(
      'healthId name phone dateOfBirth gender address emergencyContact medicalHistory createdAt updatedAt'
    );

    if (!patient) {
      return res.status(404).json({
        message: 'Patient not found',
        error: 'PATIENT_NOT_FOUND',
      });
    }

    // Return patient overview
    res.status(200).json({
      message: 'Patient overview retrieved successfully',
      patient: {
        id: patient._id,
        healthId: patient.healthId,
        name: patient.name,
        phone: patient.phone,
        dateOfBirth: patient.dateOfBirth,
        gender: patient.gender,
        address: patient.address,
        emergencyContact: patient.emergencyContact,
        medicalHistory: patient.medicalHistory,
        createdAt: patient.createdAt,
        updatedAt: patient.updatedAt,
      },
      // Optional: Include consent info for reference
      consent: {
        id: req.consent._id,
        scopes: req.consent.scopes,
        expiresAt: req.consent.expiresAt,
      },
    });
  } catch (error) {
    console.error('Error fetching patient overview:', error);
    res.status(500).json({
      message: 'Error fetching patient overview',
      error: error.message,
    });
  }
};

/**
 * Get patient timeline
 * @route GET /api/doctor/patient/:patientId/timeline
 * @access DOCTOR only with valid consent
 * 
 * Note: This controller assumes consent has already been validated by consentGuard middleware.
 * Returns merged timeline of visits and documents, sorted by createdAt descending.
 */
export const getPatientTimelineForDoctor = async (req, res) => {
  try {
    // Extract patientId from params (consent already validated by consentGuard)
    const { patientId } = req.params;

    // Extract query parameters for filtering and pagination
    const {
      startDate,
      endDate,
      types,
      limit,
      offset,
      populateRefs = false,
    } = req.query;

    // Verify patient exists
    const patient = await Patient.findById(patientId);
    if (!patient) {
      return res.status(404).json({
        message: 'Patient not found',
        error: 'PATIENT_NOT_FOUND',
      });
    }

    // Parse types if provided
    const typeArray = types ? types.split(',').map((t) => t.trim()) : null;

    // Call timeline service to get merged timeline
    const result = await getPatientTimeline(patientId, {
      startDate,
      endDate,
      types: typeArray,
      limit: limit ? parseInt(limit, 10) : null,
      offset: offset ? parseInt(offset, 10) : 0,
      populateRefs: populateRefs === 'true',
    });

    // Add consent information to response
    res.status(200).json({
      ...result,
      consent: {
        id: req.consent._id,
        scopes: req.consent.scopes,
        expiresAt: req.consent.expiresAt,
      },
    });
  } catch (error) {
    console.error('Error fetching patient timeline:', error);
    res.status(500).json({
      message: 'Error fetching patient timeline',
      error: error.message,
    });
  }
};
