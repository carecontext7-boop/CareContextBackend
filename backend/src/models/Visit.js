import mongoose from 'mongoose';

const visitSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: [true, 'Patient reference is required'],
      index: true,
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Doctor reference is required'],
      index: true,
    },
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hospital',
      default: null,
      index: true,
    },
    visitType: {
      type: String,
      enum: {
        values: ['STANDARD', 'TEMPORARY', 'EMERGENCY'],
        message: '{VALUE} is not a valid visit type',
      },
      required: [true, 'Visit type is required'],
      default: 'STANDARD',
    },
    status: {
      type: String,
      enum: {
        values: ['ACTIVE', 'COMPLETED'],
        message: '{VALUE} is not a valid status',
      },
      required: [true, 'Status is required'],
      default: 'ACTIVE',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Creator reference is required'],
      index: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      immutable: true, // Prevent modification after creation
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
visitSchema.index({ patientId: 1 });
visitSchema.index({ doctorId: 1 });
visitSchema.index({ hospitalId: 1 });
visitSchema.index({ visitType: 1 });
visitSchema.index({ status: 1 });
visitSchema.index({ createdBy: 1 });
visitSchema.index({ createdAt: -1 }); // Descending for recent visits first

// Compound indexes for common queries
visitSchema.index({ patientId: 1, status: 1 });
visitSchema.index({ doctorId: 1, status: 1 });
visitSchema.index({ patientId: 1, createdAt: -1 });
visitSchema.index({ doctorId: 1, createdAt: -1 });
visitSchema.index({ status: 1, visitType: 1 });
visitSchema.index({ hospitalId: 1, status: 1 });

// Virtual field for visit's display info
visitSchema.virtual('displayInfo').get(function () {
  return {
    id: this._id,
    patientId: this.patientId,
    doctorId: this.doctorId,
    hospitalId: this.hospitalId,
    visitType: this.visitType,
    status: this.status,
    createdAt: this.createdAt,
  };
});

// Instance method to check if visit is active
visitSchema.methods.isActive = function () {
  return this.status === 'ACTIVE';
};

// Instance method to check if visit is completed
visitSchema.methods.isCompleted = function () {
  return this.status === 'COMPLETED';
};

// Instance method to check if visit is emergency
visitSchema.methods.isEmergency = function () {
  return this.visitType === 'EMERGENCY';
};

// Instance method to complete visit
visitSchema.methods.complete = async function () {
  if (this.status === 'COMPLETED') {
    throw new Error('Visit is already completed');
  }
  this.status = 'COMPLETED';
  return await this.save();
};

// Static method to find active visits
visitSchema.statics.findActive = function () {
  return this.find({ status: 'ACTIVE' });
};

// Static method to find completed visits
visitSchema.statics.findCompleted = function () {
  return this.find({ status: 'COMPLETED' });
};

// Static method to find visits by patient
visitSchema.statics.findByPatient = function (patientId) {
  return this.find({ patientId }).sort({ createdAt: -1 });
};

// Static method to find visits by doctor
visitSchema.statics.findByDoctor = function (doctorId) {
  return this.find({ doctorId }).sort({ createdAt: -1 });
};

// Static method to find visits by hospital
visitSchema.statics.findByHospital = function (hospitalId) {
  return this.find({ hospitalId }).sort({ createdAt: -1 });
};

// Static method to find visits by type
visitSchema.statics.findByType = function (visitType) {
  return this.find({ visitType }).sort({ createdAt: -1 });
};

// Static method to find active visits by doctor
visitSchema.statics.findActiveDoctorVisits = function (doctorId) {
  return this.find({ doctorId, status: 'ACTIVE' }).sort({ createdAt: -1 });
};

// Static method to find emergency visits
visitSchema.statics.findEmergencyVisits = function () {
  return this.find({ visitType: 'EMERGENCY', status: 'ACTIVE' }).sort({
    createdAt: -1,
  });
};

// Pre-save middleware for validation
visitSchema.pre('save', function (next) {
  // Additional validation logic can be added here
  next();
});

// Pre-find middleware to populate references (optional - can be uncommented if needed)
// visitSchema.pre(/^find/, function (next) {
//   this.populate('patientId', 'name healthId phone')
//     .populate('doctorId', 'name email role')
//     .populate('hospitalId', 'name')
//     .populate('createdBy', 'name email');
//   next();
// });

const Visit = mongoose.model('Visit', visitSchema);

export default Visit;
