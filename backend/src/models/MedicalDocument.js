import mongoose from 'mongoose';

const medicalDocumentSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: [true, 'Patient reference is required'],
      index: true,
    },
    visit: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Visit',
      default: null,
      index: true,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: 'uploaderRole',
      required: [true, 'Uploader reference is required'],
      index: true,
    },
    uploaderRole: {
      type: String,
      enum: {
        values: ['User', 'Patient'],
        message: '{VALUE} is not a valid uploader role',
      },
      required: [true, 'Uploader role is required'],
    },
    type: {
      type: String,
      enum: {
        values: [
          'LAB_REPORT',
          'PRESCRIPTION',
          'IMAGING',
          'CONSENT_FORM',
          'MEDICAL_CERTIFICATE',
          'DISCHARGE_SUMMARY',
          'OTHER',
        ],
        message: '{VALUE} is not a valid document type',
      },
      required: [true, 'Document type is required'],
      index: true,
    },
    source: {
      type: String,
      enum: {
        values: ['UPLOAD', 'SCAN', 'GENERATED', 'IMPORTED'],
        message: '{VALUE} is not a valid source',
      },
      required: [true, 'Document source is required'],
      default: 'UPLOAD',
    },
    fileMeta: {
      originalName: {
        type: String,
        required: [true, 'Original file name is required'],
        trim: true,
      },
      mimeType: {
        type: String,
        required: [true, 'MIME type is required'],
        trim: true,
      },
      size: {
        type: Number,
        required: [true, 'File size is required'],
        min: [0, 'File size cannot be negative'],
      },
      encoding: {
        type: String,
        trim: true,
      },
      extension: {
        type: String,
        trim: true,
        lowercase: true,
      },
    },
    storageKey: {
      type: String,
      required: [true, 'Storage key is required'],
      trim: true,
      unique: true,
      index: true,
    },
    extractedText: {
      type: String,
      default: null,
    },
    textExtracted: {
      type: Boolean,
      default: false,
    },
    locked: {
      type: Boolean,
      default: false,
      index: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      immutable: true, // Prevent modification after creation
      index: true,
    },
  },
  {
    timestamps: true, // Adds createdAt and updatedAt automatically
    toJSON: {
      virtuals: true,
      transform: function (doc, ret) {
        // Remove internal fields when converting to JSON
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      virtuals: true,
    },
  }
);

// Indexes for better query performance
medicalDocumentSchema.index({ patient: 1 });
medicalDocumentSchema.index({ visit: 1 });
medicalDocumentSchema.index({ uploadedBy: 1 });
medicalDocumentSchema.index({ type: 1 });
medicalDocumentSchema.index({ source: 1 });
medicalDocumentSchema.index({ locked: 1 });
medicalDocumentSchema.index({ createdAt: -1 }); // Descending for recent documents first

// Compound indexes for common queries
medicalDocumentSchema.index({ patient: 1, createdAt: -1 }); // Main requested compound index
medicalDocumentSchema.index({ patient: 1, type: 1 });
medicalDocumentSchema.index({ patient: 1, visit: 1 });
medicalDocumentSchema.index({ visit: 1, type: 1 });
medicalDocumentSchema.index({ patient: 1, locked: 1 });
medicalDocumentSchema.index({ uploadedBy: 1, createdAt: -1 });

// Virtual field for document's display info
medicalDocumentSchema.virtual('displayInfo').get(function () {
  return {
    id: this._id,
    patient: this.patient,
    visit: this.visit,
    type: this.type,
    source: this.source,
    fileName: this.fileMeta?.originalName,
    fileSize: this.fileMeta?.size,
    locked: this.locked,
    createdAt: this.createdAt,
  };
});

// Instance method to check if document is locked
medicalDocumentSchema.methods.isLocked = function () {
  return this.locked === true;
};

// Instance method to lock document
medicalDocumentSchema.methods.lock = async function () {
  if (this.locked) {
    throw new Error('Document is already locked');
  }
  this.locked = true;
  return await this.save();
};

// Instance method to unlock document
medicalDocumentSchema.methods.unlock = async function () {
  if (!this.locked) {
    throw new Error('Document is not locked');
  }
  this.locked = false;
  return await this.save();
};

// Instance method to check if document belongs to a visit
medicalDocumentSchema.methods.hasVisit = function () {
  return this.visit !== null && this.visit !== undefined;
};

// Static method to find documents by patient
medicalDocumentSchema.statics.findByPatient = function (patientId) {
  return this.find({ patient: patientId }).sort({ createdAt: -1 });
};

// Static method to find documents by visit
medicalDocumentSchema.statics.findByVisit = function (visitId) {
  return this.find({ visit: visitId }).sort({ createdAt: -1 });
};

// Static method to find documents by type
medicalDocumentSchema.statics.findByType = function (type) {
  return this.find({ type }).sort({ createdAt: -1 });
};

// Static method to find locked documents
medicalDocumentSchema.statics.findLocked = function () {
  return this.find({ locked: true }).sort({ createdAt: -1 });
};

// Static method to find unlocked documents
medicalDocumentSchema.statics.findUnlocked = function () {
  return this.find({ locked: false }).sort({ createdAt: -1 });
};

// Static method to find documents by patient and type
medicalDocumentSchema.statics.findByPatientAndType = function (
  patientId,
  type
) {
  return this.find({ patient: patientId, type }).sort({ createdAt: -1 });
};

// Static method to find documents by uploader
medicalDocumentSchema.statics.findByUploader = function (uploaderId) {
  return this.find({ uploadedBy: uploaderId }).sort({ createdAt: -1 });
};

// Pre-save middleware for validation
medicalDocumentSchema.pre('save', function (next) {
  // Ensure file extension matches the original name if not set
  if (this.fileMeta?.originalName && !this.fileMeta?.extension) {
    const parts = this.fileMeta.originalName.split('.');
    if (parts.length > 1) {
      this.fileMeta.extension = parts.pop().toLowerCase();
    }
  }
  next();
});

// Pre-find middleware to populate references (optional - can be uncommented if needed)
// medicalDocumentSchema.pre(/^find/, function (next) {
//   this.populate('patient', 'name healthId phone')
//     .populate('visit', 'visitType status')
//     .populate('uploadedBy', 'name email');
//   next();
// });

const MedicalDocument = mongoose.model('MedicalDocument', medicalDocumentSchema);

export default MedicalDocument;
