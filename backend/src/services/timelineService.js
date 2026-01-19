import Visit from '../models/Visit.js';
import MedicalDocument from '../models/MedicalDocument.js';

/**
 * Normalize a visit into a timeline item
 * @param {Object} visit - Visit document from database
 * @returns {Object} Normalized timeline item
 */
const normalizeVisit = (visit) => {
  return {
    id: visit._id,
    type: 'VISIT',
    itemType: 'visit',
    createdAt: visit.createdAt,
    timestamp: visit.createdAt,
    data: {
      visitId: visit._id,
      patientId: visit.patientId,
      doctorId: visit.doctorId,
      hospitalId: visit.hospitalId,
      visitType: visit.visitType,
      status: visit.status,
      createdBy: visit.createdBy,
    },
    metadata: {
      visitType: visit.visitType,
      status: visit.status,
      isActive: visit.status === 'ACTIVE',
      isCompleted: visit.status === 'COMPLETED',
    },
  };
};

/**
 * Normalize a medical document into a timeline item
 * @param {Object} document - MedicalDocument from database
 * @returns {Object} Normalized timeline item
 */
const normalizeDocument = (document) => {
  return {
    id: document._id,
    type: 'DOCUMENT',
    itemType: 'document',
    createdAt: document.createdAt,
    timestamp: document.createdAt,
    data: {
      documentId: document._id,
      patientId: document.patient,
      visitId: document.visit,
      uploadedBy: document.uploadedBy,
      uploaderRole: document.uploaderRole,
      documentType: document.type,
      source: document.source,
      storageKey: document.storageKey,
      locked: document.locked,
      fileMeta: {
        originalName: document.fileMeta?.originalName,
        mimeType: document.fileMeta?.mimeType,
        size: document.fileMeta?.size,
        extension: document.fileMeta?.extension,
      },
    },
    metadata: {
      documentType: document.type,
      source: document.source,
      locked: document.locked,
      hasVisit: document.visit !== null && document.visit !== undefined,
      fileName: document.fileMeta?.originalName,
      fileSize: document.fileMeta?.size,
    },
  };
};

/**
 * Get patient timeline with visits and documents
 * @param {string} patientId - Patient ID
 * @param {Object} options - Optional filters and pagination
 * @returns {Promise<Object>} Timeline data with items and metadata
 */
export const getPatientTimeline = async (patientId, options = {}) => {
  try {
    const {
      startDate = null,
      endDate = null,
      types = null, // ['VISIT', 'DOCUMENT'] or null for all
      limit = null,
      offset = 0,
      populateRefs = false,
    } = options;

    // Build date filter
    const dateFilter = {};
    if (startDate || endDate) {
      dateFilter.createdAt = {};
      if (startDate) dateFilter.createdAt.$gte = new Date(startDate);
      if (endDate) dateFilter.createdAt.$lte = new Date(endDate);
    }

    // Determine what to fetch based on types filter
    const shouldFetchVisits = !types || types.includes('VISIT');
    const shouldFetchDocuments = !types || types.includes('DOCUMENT');

    // Fetch visits and documents in parallel
    const [visits, documents] = await Promise.all([
      shouldFetchVisits
        ? Visit.find({
            patientId,
            ...dateFilter,
          })
            .select(
              '_id patientId doctorId hospitalId visitType status createdBy createdAt'
            )
            .lean()
            .exec()
        : Promise.resolve([]),
      shouldFetchDocuments
        ? MedicalDocument.find({
            patient: patientId,
            ...dateFilter,
          })
            .select(
              '_id patient visit uploadedBy uploaderRole type source fileMeta storageKey locked createdAt'
            )
            .lean()
            .exec()
        : Promise.resolve([]),
    ]);

    // Normalize items
    const normalizedVisits = visits.map(normalizeVisit);
    const normalizedDocuments = documents.map(normalizeDocument);

    // Merge and sort by createdAt descending
    const timeline = [...normalizedVisits, ...normalizedDocuments].sort(
      (a, b) => {
        const dateA = new Date(a.createdAt);
        const dateB = new Date(b.createdAt);
        return dateB - dateA; // Descending order (newest first)
      }
    );

    // Apply pagination if specified
    const totalItems = timeline.length;
    const paginatedTimeline =
      limit !== null ? timeline.slice(offset, offset + limit) : timeline;

    // Optionally populate references
    let finalTimeline = paginatedTimeline;
    if (populateRefs && paginatedTimeline.length > 0) {
      finalTimeline = await populateTimelineReferences(paginatedTimeline);
    }

    return {
      success: true,
      data: {
        timeline: finalTimeline,
        metadata: {
          total: totalItems,
          count: finalTimeline.length,
          offset,
          limit: limit || totalItems,
          hasMore: limit !== null && offset + limit < totalItems,
          filters: {
            patientId,
            startDate,
            endDate,
            types: types || ['VISIT', 'DOCUMENT'],
          },
          stats: {
            totalVisits: normalizedVisits.length,
            totalDocuments: normalizedDocuments.length,
            activeVisits: normalizedVisits.filter(
              (v) => v.metadata.isActive
            ).length,
            lockedDocuments: normalizedDocuments.filter(
              (d) => d.metadata.locked
            ).length,
          },
        },
      },
    };
  } catch (error) {
    console.error('Error fetching patient timeline:', error);
    throw new Error(`Failed to fetch patient timeline: ${error.message}`);
  }
};

/**
 * Get timeline for a specific visit
 * @param {string} visitId - Visit ID
 * @param {Object} options - Optional filters
 * @returns {Promise<Object>} Timeline data for the visit
 */
export const getVisitTimeline = async (visitId, options = {}) => {
  try {
    const { populateRefs = false } = options;

    // Fetch visit and its documents in parallel
    const [visit, documents] = await Promise.all([
      Visit.findById(visitId).lean().exec(),
      MedicalDocument.find({ visit: visitId })
        .select(
          '_id patient visit uploadedBy uploaderRole type source fileMeta storageKey locked createdAt'
        )
        .lean()
        .exec(),
    ]);

    if (!visit) {
      throw new Error('Visit not found');
    }

    // Normalize items
    const normalizedVisit = normalizeVisit(visit);
    const normalizedDocuments = documents.map(normalizeDocument);

    // Merge and sort
    const timeline = [normalizedVisit, ...normalizedDocuments].sort(
      (a, b) => {
        const dateA = new Date(a.createdAt);
        const dateB = new Date(b.createdAt);
        return dateB - dateA;
      }
    );

    // Optionally populate references
    let finalTimeline = timeline;
    if (populateRefs && timeline.length > 0) {
      finalTimeline = await populateTimelineReferences(timeline);
    }

    return {
      success: true,
      data: {
        timeline: finalTimeline,
        metadata: {
          total: timeline.length,
          visitId,
          stats: {
            totalDocuments: normalizedDocuments.length,
            lockedDocuments: normalizedDocuments.filter((d) => d.metadata.locked)
              .length,
            documentTypes: [
              ...new Set(normalizedDocuments.map((d) => d.metadata.documentType)),
            ],
          },
        },
      },
    };
  } catch (error) {
    console.error('Error fetching visit timeline:', error);
    throw new Error(`Failed to fetch visit timeline: ${error.message}`);
  }
};

/**
 * Populate references in timeline items (optional enhancement)
 * @param {Array} timeline - Array of timeline items
 * @returns {Promise<Array>} Timeline with populated references
 */
const populateTimelineReferences = async (timeline) => {
  // This is a placeholder for future implementation
  // You can use mongoose populate or manual lookups here
  // For now, just return the timeline as-is
  return timeline;
};

/**
 * Get timeline statistics for a patient
 * @param {string} patientId - Patient ID
 * @param {Object} options - Optional date range filters
 * @returns {Promise<Object>} Timeline statistics
 */
export const getTimelineStats = async (patientId, options = {}) => {
  try {
    const { startDate = null, endDate = null } = options;

    // Build date filter
    const dateFilter = {};
    if (startDate || endDate) {
      dateFilter.createdAt = {};
      if (startDate) dateFilter.createdAt.$gte = new Date(startDate);
      if (endDate) dateFilter.createdAt.$lte = new Date(endDate);
    }

    // Fetch counts in parallel
    const [
      totalVisits,
      activeVisits,
      completedVisits,
      totalDocuments,
      lockedDocuments,
      documentsByType,
      visitsByType,
    ] = await Promise.all([
      Visit.countDocuments({ patientId, ...dateFilter }),
      Visit.countDocuments({ patientId, status: 'ACTIVE', ...dateFilter }),
      Visit.countDocuments({ patientId, status: 'COMPLETED', ...dateFilter }),
      MedicalDocument.countDocuments({ patient: patientId, ...dateFilter }),
      MedicalDocument.countDocuments({
        patient: patientId,
        locked: true,
        ...dateFilter,
      }),
      MedicalDocument.aggregate([
        { $match: { patient: patientId, ...dateFilter } },
        { $group: { _id: '$type', count: { $sum: 1 } } },
      ]),
      Visit.aggregate([
        { $match: { patientId, ...dateFilter } },
        { $group: { _id: '$visitType', count: { $sum: 1 } } },
      ]),
    ]);

    return {
      success: true,
      data: {
        stats: {
          visits: {
            total: totalVisits,
            active: activeVisits,
            completed: completedVisits,
            byType: visitsByType.reduce((acc, item) => {
              acc[item._id] = item.count;
              return acc;
            }, {}),
          },
          documents: {
            total: totalDocuments,
            locked: lockedDocuments,
            unlocked: totalDocuments - lockedDocuments,
            byType: documentsByType.reduce((acc, item) => {
              acc[item._id] = item.count;
              return acc;
            }, {}),
          },
          timeline: {
            totalItems: totalVisits + totalDocuments,
          },
        },
        filters: {
          patientId,
          startDate,
          endDate,
        },
      },
    };
  } catch (error) {
    console.error('Error fetching timeline stats:', error);
    throw new Error(`Failed to fetch timeline stats: ${error.message}`);
  }
};

/**
 * Search timeline items
 * @param {string} patientId - Patient ID
 * @param {Object} searchOptions - Search criteria
 * @returns {Promise<Object>} Filtered timeline items
 */
export const searchTimeline = async (patientId, searchOptions = {}) => {
  try {
    const {
      documentType = null,
      visitType = null,
      status = null,
      locked = null,
      source = null,
      startDate = null,
      endDate = null,
      limit = 50,
      offset = 0,
    } = searchOptions;

    // Build filters
    const visitFilter = { patientId };
    const documentFilter = { patient: patientId };

    // Date filters
    if (startDate || endDate) {
      const dateRange = {};
      if (startDate) dateRange.$gte = new Date(startDate);
      if (endDate) dateRange.$lte = new Date(endDate);
      visitFilter.createdAt = dateRange;
      documentFilter.createdAt = dateRange;
    }

    // Visit-specific filters
    if (visitType) visitFilter.visitType = visitType;
    if (status) visitFilter.status = status;

    // Document-specific filters
    if (documentType) documentFilter.type = documentType;
    if (locked !== null) documentFilter.locked = locked;
    if (source) documentFilter.source = source;

    // Fetch data
    const [visits, documents] = await Promise.all([
      Visit.find(visitFilter).lean().exec(),
      MedicalDocument.find(documentFilter).lean().exec(),
    ]);

    // Normalize and merge
    const timeline = [
      ...visits.map(normalizeVisit),
      ...documents.map(normalizeDocument),
    ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    // Paginate
    const totalItems = timeline.length;
    const paginatedTimeline = timeline.slice(offset, offset + limit);

    return {
      success: true,
      data: {
        timeline: paginatedTimeline,
        metadata: {
          total: totalItems,
          count: paginatedTimeline.length,
          offset,
          limit,
          hasMore: offset + limit < totalItems,
          filters: searchOptions,
        },
      },
    };
  } catch (error) {
    console.error('Error searching timeline:', error);
    throw new Error(`Failed to search timeline: ${error.message}`);
  }
};

export default {
  getPatientTimeline,
  getVisitTimeline,
  getTimelineStats,
  searchTimeline,
};
