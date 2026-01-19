import mongoose from 'mongoose';

const patientSchema = new mongoose.Schema(
  {
    healthId: {
      type: String,
      unique: true,
      sparse: true, // Allows multiple null values if healthId is not always present
      trim: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters long'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    phone: {
      type: String,
      trim: true,
      index: true,
      match: [
        /^[+]?[(]?[0-9]{1,4}[)]?[-\s\.]?[(]?[0-9]{1,4}[)]?[-\s\.]?[0-9]{1,9}$/,
        'Please provide a valid phone number',
      ],
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
      sparse: true, // Allows multiple nulls, unique if present
      match: [
        /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/,
        'Please provide a valid email address',
      ],
    },
    passwordHash: {
      type: String,
      select: false, // Don't include password in queries by default
      // Only required for SELF registration mode
    },
    pinHash: {
      type: String,
      select: false, // Don't include PIN in queries by default
      // Alternative auth method (4-6 digit PIN)
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false, // Not required for self-registered patients
      default: null,
    },
    registrationMode: {
      type: String,
      enum: {
        values: ['SELF', 'ASSISTED', 'TEMPORARY'],
        message: '{VALUE} is not a valid registration mode',
      },
      required: [true, 'Registration mode is required'],
    },
    claimed: {
      type: Boolean,
      default: false,
    },
    claimedAt: {
      type: Date,
      default: null,
    },
    claimedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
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
patientSchema.index({ healthId: 1 });
patientSchema.index({ phone: 1 });
patientSchema.index({ createdBy: 1 });
patientSchema.index({ registrationMode: 1 });
patientSchema.index({ claimed: 1 });
patientSchema.index({ claimedBy: 1 });
patientSchema.index({ isActive: 1 });
patientSchema.index({ createdAt: -1 }); // Descending for recent patients first

// Compound indexes for common queries
patientSchema.index({ isActive: 1, registrationMode: 1 });
patientSchema.index({ createdBy: 1, isActive: 1 });

// Virtual field for patient's display info
patientSchema.virtual('displayInfo').get(function () {
  return {
    id: this._id,
    healthId: this.healthId,
    name: this.name,
    phone: this.phone,
    registrationMode: this.registrationMode,
    claimed: this.claimed,
    claimedAt: this.claimedAt,
    claimedBy: this.claimedBy,
    isActive: this.isActive,
  };
});

// Instance method to check if patient is claimed
patientSchema.methods.isClaimed = function () {
  return this.claimed === true;
};

// Instance method to check if patient is temporary
patientSchema.methods.isTemporary = function () {
  return this.registrationMode === 'TEMPORARY';
};

// Instance method to claim patient
patientSchema.methods.claim = async function (claimingPatientId) {
  if (this.claimed) {
    throw new Error('Patient is already claimed');
  }
  // Allow all registration modes to be claimed (for phone verification)
  this.claimed = true;
  this.claimedAt = new Date();
  this.claimedBy = claimingPatientId;
  return await this.save();
};

// Static method to find active patients
patientSchema.statics.findActive = function () {
  return this.find({ isActive: true });
};

// Static method to find patients by registration mode
patientSchema.statics.findByRegistrationMode = function (mode) {
  return this.find({ registrationMode: mode, isActive: true });
};

// Static method to find unclaimed temporary patients
patientSchema.statics.findUnclaimedTemporary = function () {
  return this.find({
    registrationMode: 'TEMPORARY',
    claimed: false,
    isActive: true,
  });
};

// Static method to find patients by creator
patientSchema.statics.findByCreator = function (userId) {
  return this.find({ createdBy: userId, isActive: true });
};

// Pre-save middleware for additional validation
patientSchema.pre('save', function (next) {
  // For admin-created or assisted patients, ensure they start as unclaimed
  // Self-registered patients are automatically claimed during registration
  if (this.isNew && this.registrationMode !== 'SELF' && this.claimed) {
    this.claimed = false;
  }
  next();
});

const Patient = mongoose.model('Patient', patientSchema);

export default Patient;
