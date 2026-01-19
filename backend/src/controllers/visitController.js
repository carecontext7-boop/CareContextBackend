import { Visit, Patient, User, AuditLog } from '../models/index.js';

/**
 * Get all visits with filtering
 * @route GET /api/visits
 * @access ADMIN (can see all) or DOCTOR (can only see their own visits)
 * @query doctorId - Filter by doctor ID (ADMIN only)
 * @query startDate - Filter visits created on or after this date
 * @query endDate - Filter visits created on or before this date
 * @query status - Filter by status (ACTIVE, COMPLETED)
 * @query visitType - Filter by type (STANDARD, TEMPORARY, EMERGENCY)
 * @query page - Page number (default: 1)
 * @query limit - Items per page (default: 10, max: 100)
 */
export const getAllVisits = async (req, res) => {
  try {
    const {
      doctorId,
      startDate,
      endDate,
      status,
      visitType,
      page = 1,
      limit = 10,
    } = req.query;

    // Build query filter
    const filter = {};

    // Authorization: DOCTOR can only see their own visits
    if (req.user.role === 'DOCTOR') {
      filter.doctorId = req.user.userId;
    } else if (req.user.role === 'ADMIN') {
      // ADMIN can filter by doctorId if provided
      if (doctorId) {
        filter.doctorId = doctorId;
      }
    } else {
      // Other roles are not allowed
      return res.status(403).json({
        message: 'Access denied. Only ADMIN and DOCTOR roles can view visits.',
      });
    }

    // Date filtering
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) {
        filter.createdAt.$gte = new Date(startDate);
      }
      if (endDate) {
        // Set to end of day for endDate
        const endDateTime = new Date(endDate);
        endDateTime.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = endDateTime;
      }
    }

    // Status filtering
    if (status) {
      if (!['ACTIVE', 'COMPLETED'].includes(status)) {
        return res.status(400).json({
          message: 'Invalid status. Must be ACTIVE or COMPLETED',
        });
      }
      filter.status = status;
    }

    // Visit type filtering
    if (visitType) {
      if (!['STANDARD', 'TEMPORARY', 'EMERGENCY'].includes(visitType)) {
        return res.status(400).json({
          message: 'Invalid visitType. Must be STANDARD, TEMPORARY, or EMERGENCY',
        });
      }
      filter.visitType = visitType;
    }

    // Pagination
    const pageNum = parseInt(page, 10);
    const limitNum = Math.min(parseInt(limit, 10), 100); // Max 100 items per page
    const skip = (pageNum - 1) * limitNum;

    // Execute query
    const [visits, totalCount] = await Promise.all([
      Visit.find(filter)
        .populate([
          { path: 'patientId', select: 'healthId name phone' },
          { path: 'doctorId', select: 'name email role' },
          { path: 'createdBy', select: 'name email' },
        ])
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Visit.countDocuments(filter),
    ]);

    // Format response
    const formattedVisits = visits.map((visit) => ({
      id: visit._id,
      patient: {
        id: visit.patientId._id,
        healthId: visit.patientId.healthId,
        name: visit.patientId.name,
        phone: visit.patientId.phone,
      },
      doctor: {
        id: visit.doctorId._id,
        name: visit.doctorId.name,
        email: visit.doctorId.email,
        role: visit.doctorId.role,
      },
      hospitalId: visit.hospitalId,
      visitType: visit.visitType,
      status: visit.status,
      createdAt: visit.createdAt,
      updatedAt: visit.updatedAt,
      createdBy: {
        id: visit.createdBy._id,
        name: visit.createdBy.name,
        email: visit.createdBy.email,
      },
    }));

    res.status(200).json({
      visits: formattedVisits,
      pagination: {
        currentPage: pageNum,
        totalPages: Math.ceil(totalCount / limitNum),
        totalItems: totalCount,
        itemsPerPage: limitNum,
        hasNextPage: pageNum < Math.ceil(totalCount / limitNum),
        hasPreviousPage: pageNum > 1,
      },
      filters: {
        doctorId: filter.doctorId || null,
        startDate: startDate || null,
        endDate: endDate || null,
        status: status || null,
        visitType: visitType || null,
      },
    });
  } catch (error) {
    console.error('Error fetching visits:', error);
    res.status(500).json({
      message: 'Error fetching visits',
      error: error.message,
    });
  }
};

/**
 * Get visit by ID
 * @route GET /api/visits/:visitId
 * @access ADMIN (always) or DOCTOR (only if doctorId matches visit.doctorId)
 */
export const getVisitById = async (req, res) => {
  try {
    const { visitId } = req.params;

    // Find the visit
    const visit = await Visit.findById(visitId).populate([
      { path: 'patientId', select: 'healthId name phone' },
      { path: 'doctorId', select: 'name email role' },
      { path: 'createdBy', select: 'name email' },
    ]);

    if (!visit) {
      return res.status(404).json({ message: 'Visit not found' });
    }

    // Authorization check
    // Allow if user is ADMIN or if user is DOCTOR and doctorId matches visit.doctorId
    const isAdmin = req.user.role === 'ADMIN';
    const isDoctorOwner = req.user.role === 'DOCTOR' && 
                          visit.doctorId._id.toString() === req.user.userId;

    if (!isAdmin && !isDoctorOwner) {
      return res.status(403).json({
        message: 'Access denied. You can only view visits assigned to you.',
      });
    }

    // Return visit metadata (no medical data)
    res.status(200).json({
      visit: {
        id: visit._id,
        patient: {
          id: visit.patientId._id,
          healthId: visit.patientId.healthId,
          name: visit.patientId.name,
          phone: visit.patientId.phone,
        },
        doctor: {
          id: visit.doctorId._id,
          name: visit.doctorId.name,
          email: visit.doctorId.email,
          role: visit.doctorId.role,
        },
        hospitalId: visit.hospitalId,
        visitType: visit.visitType,
        status: visit.status,
        createdAt: visit.createdAt,
        updatedAt: visit.updatedAt,
        createdBy: {
          id: visit.createdBy._id,
          name: visit.createdBy.name,
          email: visit.createdBy.email,
        },
      },
    });
  } catch (error) {
    console.error('Error fetching visit:', error);
    res.status(500).json({
      message: 'Error fetching visit',
      error: error.message,
    });
  }
};

/**
 * Create a new visit
 * @route POST /api/visits
 * @access ADMIN only
 */
export const createVisit = async (req, res) => {
  try {
    const { patientHealthId, doctorId, visitType, hospitalId } = req.body;

    // Validation
    if (!patientHealthId) {
      return res.status(400).json({ message: 'Patient health ID is required' });
    }

    if (!doctorId) {
      return res.status(400).json({ message: 'Doctor ID is required' });
    }

    if (!visitType) {
      return res.status(400).json({ message: 'Visit type is required' });
    }

    if (!['STANDARD', 'TEMPORARY', 'EMERGENCY'].includes(visitType)) {
      return res.status(400).json({
        message: 'Invalid visit type. Must be STANDARD, TEMPORARY, or EMERGENCY',
      });
    }

    // Validate patient existence by healthId
    const patient = await Patient.findOne({ healthId: patientHealthId });
    if (!patient) {
      return res.status(404).json({ 
        message: 'Patient not found with the provided health ID' 
      });
    }

    if (!patient.isActive) {
      return res.status(400).json({ 
        message: 'Patient is not active' 
      });
    }

    // Validate doctor existence
    const doctor = await User.findById(doctorId);
    if (!doctor) {
      return res.status(404).json({ 
        message: 'Doctor not found' 
      });
    }

    if (!doctor.isActive) {
      return res.status(400).json({ 
        message: 'Doctor is not active' 
      });
    }

    if (doctor.role !== 'DOCTOR' && doctor.role !== 'ADMIN') {
      return res.status(400).json({ 
        message: 'The specified user is not a doctor' 
      });
    }

    // Create new visit
    const visit = new Visit({
      patientId: patient._id,
      doctorId,
      hospitalId: hospitalId || undefined,
      visitType,
      status: 'ACTIVE',
      createdBy: req.user.userId,
    });

    await visit.save();

    // Create audit log entry
    await AuditLog.createLog({
      actorId: req.user.userId,
      actionType: 'CREATE_VISIT',
      targetId: visit._id,
      targetType: 'Visit',
      metadata: {
        patientId: patient._id,
        patientHealthId: patient.healthId,
        doctorId,
        visitType,
        status: visit.status,
      },
      ipAddress: req.ip || req.connection.remoteAddress,
      userAgent: req.headers['user-agent'],
    });

    // Populate references for response
    await visit.populate([
      { path: 'patientId', select: 'healthId name phone' },
      { path: 'doctorId', select: 'name email role' },
      { path: 'createdBy', select: 'name email' },
    ]);

    // Return visit info
    res.status(201).json({
      message: 'Visit created successfully',
      visit: {
        id: visit._id,
        patient: {
          id: visit.patientId._id,
          healthId: visit.patientId.healthId,
          name: visit.patientId.name,
          phone: visit.patientId.phone,
        },
        doctor: {
          id: visit.doctorId._id,
          name: visit.doctorId.name,
          email: visit.doctorId.email,
          role: visit.doctorId.role,
        },
        hospitalId: visit.hospitalId,
        visitType: visit.visitType,
        status: visit.status,
        createdAt: visit.createdAt,
        createdBy: {
          id: visit.createdBy._id,
          name: visit.createdBy.name,
          email: visit.createdBy.email,
        },
      },
    });
  } catch (error) {
    console.error('Error creating visit:', error);
    res.status(500).json({
      message: 'Error creating visit',
      error: error.message,
    });
  }
};
