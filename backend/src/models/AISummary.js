import mongoose from 'mongoose';

const aiSummarySchema = new mongoose.Schema({
  patientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Patient',
    required: [true, 'Patient ID is required'],
    index: true,
  },
  doctorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Doctor ID is required'],
    index: true,
  },
  source: {
    type: String,
    enum: {
      values: ['documents'],
      message: '{VALUE} is not a valid source',
    },
    default: 'documents',
  },
  summaryText: {
    type: String,
    required: [true, 'Summary text is required'],
    trim: true,
  },
  keyPoints: {
    type: [String],
    default: [],
  },
  riskFlags: {
    type: [String],
    default: [],
  },
  model: {
    type: String,
    default: 'gemini-1.5-flash',
  },
  createdAt: {
    type: Date,
    default: Date.now,
    immutable: true,
  },
});

// Compound index for efficient queries
aiSummarySchema.index({ patientId: 1, createdAt: -1 });
aiSummarySchema.index({ doctorId: 1, createdAt: -1 });

// Virtual for formatted creation date
aiSummarySchema.virtual('formattedDate').get(function () {
  return this.createdAt.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
});

// Method to get summary with populated references
aiSummarySchema.methods.getPopulated = async function () {
  return await this.populate([
    { path: 'patientId', select: 'firstName lastName email' },
    { path: 'doctorId', select: 'firstName lastName email role' },
  ]);
};

// Static method to get summaries by patient
aiSummarySchema.statics.getByPatient = function (patientId, limit = 10) {
  return this.find({ patientId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate('doctorId', 'firstName lastName email role');
};

// Static method to get summaries by doctor
aiSummarySchema.statics.getByDoctor = function (doctorId, limit = 10) {
  return this.find({ doctorId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate('patientId', 'firstName lastName email');
};

// Static method to get latest summary for a patient
aiSummarySchema.statics.getLatestForPatient = function (patientId) {
  return this.findOne({ patientId })
    .sort({ createdAt: -1 })
    .populate([
      { path: 'patientId', select: 'firstName lastName email' },
      { path: 'doctorId', select: 'firstName lastName email role' },
    ]);
};

const AISummary = mongoose.model('AISummary', aiSummarySchema);

export default AISummary;
