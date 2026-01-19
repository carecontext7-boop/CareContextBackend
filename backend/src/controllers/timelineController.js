import {
  getPatientTimeline,
  getVisitTimeline,
  getTimelineStats,
  searchTimeline,
} from '../services/timelineService.js';
import { Patient, Visit } from '../models/index.js';

/**
 * Get patient timeline
 * @route GET /api/timeline/patient/:patientId
 * @access ADMIN, DOCTOR (if assigned to patient), PATIENT (if own timeline)
 */
export const getPatientTimelineController = async (req, res) => {
  try {
    const { patientId } = req.params;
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
      return res.status(404).json({ message: 'Patient not found' });
    }

    // Authorization check
    const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'SYS_ADMIN';
    const isPatientOwner =
      req.user.role === 'PATIENT' &&
      req.user.patientProfile?.toString() === patientId;

    // For doctors, check if they have any visits with this patient
    let isDoctorAssigned = false;
    if (req.user.role === 'DOCTOR') {
      const visitExists = await Visit.exists({
        patientId,
        doctorId: req.user.userId,
      });
      isDoctorAssigned = !!visitExists;
    }

    if (!isAdmin && !isPatientOwner && !isDoctorAssigned) {
      return res.status(403).json({
        message: 'Access denied. You do not have permission to view this timeline.',
      });
    }

    // Parse types if provided
    const typeArray = types ? types.split(',').map((t) => t.trim()) : null;

    // Get timeline
    const result = await getPatientTimeline(patientId, {
      startDate,
      endDate,
      types: typeArray,
      limit: limit ? parseInt(limit, 10) : null,
      offset: offset ? parseInt(offset, 10) : 0,
      populateRefs: populateRefs === 'true',
    });

    res.status(200).json(result);
  } catch (error) {
    console.error('Error fetching patient timeline:', error);
    res.status(500).json({
      message: 'Error fetching patient timeline',
      error: error.message,
    });
  }
};

/**
 * Get visit timeline (visit + associated documents)
 * @route GET /api/timeline/visit/:visitId
 * @access ADMIN, DOCTOR (if assigned to visit)
 */
export const getVisitTimelineController = async (req, res) => {
  try {
    const { visitId } = req.params;
    const { populateRefs = false } = req.query;

    // Verify visit exists
    const visit = await Visit.findById(visitId);
    if (!visit) {
      return res.status(404).json({ message: 'Visit not found' });
    }

    // Authorization check
    const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'SYS_ADMIN';
    const isDoctorAssigned =
      req.user.role === 'DOCTOR' &&
      visit.doctorId.toString() === req.user.userId;

    if (!isAdmin && !isDoctorAssigned) {
      return res.status(403).json({
        message:
          'Access denied. You do not have permission to view this visit timeline.',
      });
    }

    // Get timeline
    const result = await getVisitTimeline(visitId, {
      populateRefs: populateRefs === 'true',
    });

    res.status(200).json(result);
  } catch (error) {
    console.error('Error fetching visit timeline:', error);
    res.status(500).json({
      message: 'Error fetching visit timeline',
      error: error.message,
    });
  }
};

/**
 * Get timeline statistics for a patient
 * @route GET /api/timeline/patient/:patientId/stats
 * @access ADMIN, DOCTOR (if assigned to patient), PATIENT (if own timeline)
 */
export const getTimelineStatsController = async (req, res) => {
  try {
    const { patientId } = req.params;
    const { startDate, endDate } = req.query;

    // Verify patient exists
    const patient = await Patient.findById(patientId);
    if (!patient) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    // Authorization check (same as getPatientTimelineController)
    const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'SYS_ADMIN';
    const isPatientOwner =
      req.user.role === 'PATIENT' &&
      req.user.patientProfile?.toString() === patientId;

    let isDoctorAssigned = false;
    if (req.user.role === 'DOCTOR') {
      const visitExists = await Visit.exists({
        patientId,
        doctorId: req.user.userId,
      });
      isDoctorAssigned = !!visitExists;
    }

    if (!isAdmin && !isPatientOwner && !isDoctorAssigned) {
      return res.status(403).json({
        message:
          'Access denied. You do not have permission to view these statistics.',
      });
    }

    // Get stats
    const result = await getTimelineStats(patientId, {
      startDate,
      endDate,
    });

    res.status(200).json(result);
  } catch (error) {
    console.error('Error fetching timeline stats:', error);
    res.status(500).json({
      message: 'Error fetching timeline stats',
      error: error.message,
    });
  }
};

/**
 * Search timeline with filters
 * @route GET /api/timeline/patient/:patientId/search
 * @access ADMIN, DOCTOR (if assigned to patient), PATIENT (if own timeline)
 */
export const searchTimelineController = async (req, res) => {
  try {
    const { patientId } = req.params;
    const {
      documentType,
      visitType,
      status,
      locked,
      source,
      startDate,
      endDate,
      limit,
      offset,
    } = req.query;

    // Verify patient exists
    const patient = await Patient.findById(patientId);
    if (!patient) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    // Authorization check (same as getPatientTimelineController)
    const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'SYS_ADMIN';
    const isPatientOwner =
      req.user.role === 'PATIENT' &&
      req.user.patientProfile?.toString() === patientId;

    let isDoctorAssigned = false;
    if (req.user.role === 'DOCTOR') {
      const visitExists = await Visit.exists({
        patientId,
        doctorId: req.user.userId,
      });
      isDoctorAssigned = !!visitExists;
    }

    if (!isAdmin && !isPatientOwner && !isDoctorAssigned) {
      return res.status(403).json({
        message: 'Access denied. You do not have permission to search this timeline.',
      });
    }

    // Parse locked as boolean if provided
    let lockedBool = null;
    if (locked !== undefined) {
      lockedBool = locked === 'true';
    }

    // Search timeline
    const result = await searchTimeline(patientId, {
      documentType,
      visitType,
      status,
      locked: lockedBool,
      source,
      startDate,
      endDate,
      limit: limit ? parseInt(limit, 10) : 50,
      offset: offset ? parseInt(offset, 10) : 0,
    });

    res.status(200).json(result);
  } catch (error) {
    console.error('Error searching timeline:', error);
    res.status(500).json({
      message: 'Error searching timeline',
      error: error.message,
    });
  }
};

export default {
  getPatientTimelineController,
  getVisitTimelineController,
  getTimelineStatsController,
  searchTimelineController,
};
