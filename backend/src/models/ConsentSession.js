import mongoose from 'mongoose';

const consentSessionSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: [true, 'Patient reference is required'],
      index: true,
    },
    grantedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Granted to user reference is required'],
      index: true,
    },
    scopes: {
      type: [String],
      required: [true, 'At least one scope is required'],
      validate: {
        validator: function (scopes) {
          return scopes && scopes.length > 0;
        },
        message: 'Scopes array cannot be empty',
      },
      enum: {
        values: [
          'READ_BASIC',
          'READ_MEDICAL',
          'READ_PRESCRIPTIONS',
          'READ_LAB_RESULTS',
          'WRITE_MEDICAL',
          'WRITE_PRESCRIPTIONS',
          'FULL_ACCESS',
        ],
        message: '{VALUE} is not a valid scope',
      },
    },
    purpose: {
      type: String,
      required: [true, 'Purpose is required'],
      trim: true,
      minlength: [5, 'Purpose must be at least 5 characters long'],
      maxlength: [500, 'Purpose cannot exceed 500 characters'],
    },
    status: {
      type: String,
      enum: {
        values: ['ACTIVE', 'EXPIRED', 'REVOKED'],
        message: '{VALUE} is not a valid status',
      },
      required: [true, 'Status is required'],
      default: 'ACTIVE',
      index: true,
    },
    expiresAt: {
      type: Date,
      required: [true, 'Expiration date is required'],
      index: true,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    createdByIp: {
      type: String,
      required: [true, 'Creator IP address is required'],
      trim: true,
      validate: {
        validator: function (ip) {
          // Basic IP validation (IPv4 and IPv6)
          const ipv4Regex = /^(\d{1,3}\.){3}\d{1,3}$/;
          const ipv6Regex = /^([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$/;
          return ipv4Regex.test(ip) || ipv6Regex.test(ip) || ip === '::1' || ip === 'localhost';
        },
        message: 'Invalid IP address format',
      },
    },
    createdByDevice: {
      type: String,
      required: [true, 'Creator device information is required'],
      trim: true,
      maxlength: [500, 'Device information cannot exceed 500 characters'],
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
consentSessionSchema.index({ patient: 1 });
consentSessionSchema.index({ grantedTo: 1 });
consentSessionSchema.index({ status: 1 });
consentSessionSchema.index({ expiresAt: 1 });
consentSessionSchema.index({ createdAt: -1 });

// Compound indexes for common queries
consentSessionSchema.index({ patient: 1, status: 1 });
consentSessionSchema.index({ grantedTo: 1, status: 1 });
consentSessionSchema.index({ patient: 1, grantedTo: 1 });
consentSessionSchema.index({ status: 1, expiresAt: 1 });

// Virtual field for checking if consent is currently valid
consentSessionSchema.virtual('isValid').get(function () {
  return (
    this.status === 'ACTIVE' &&
    this.expiresAt > new Date() &&
    this.revokedAt === null
  );
});

// Virtual field for display info
consentSessionSchema.virtual('displayInfo').get(function () {
  return {
    id: this._id,
    patient: this.patient,
    grantedTo: this.grantedTo,
    scopes: this.scopes,
    purpose: this.purpose,
    status: this.status,
    expiresAt: this.expiresAt,
    isValid: this.isValid,
    createdAt: this.createdAt,
  };
});

// Instance method to check if consent is active
consentSessionSchema.methods.isActive = function () {
  return this.status === 'ACTIVE' && this.expiresAt > new Date();
};

// Instance method to check if consent has specific scope
consentSessionSchema.methods.hasScope = function (scope) {
  return this.scopes.includes(scope) || this.scopes.includes('FULL_ACCESS');
};

// Instance method to revoke consent
consentSessionSchema.methods.revoke = async function () {
  if (this.status === 'REVOKED') {
    throw new Error('Consent session is already revoked');
  }
  this.status = 'REVOKED';
  this.revokedAt = new Date();
  return await this.save();
};

// Instance method to check if expired
consentSessionSchema.methods.isExpired = function () {
  return this.expiresAt <= new Date() || this.status === 'EXPIRED';
};

// Static method to find active consents
consentSessionSchema.statics.findActive = function () {
  return this.find({
    status: 'ACTIVE',
    expiresAt: { $gt: new Date() },
  });
};

// Static method to find consents by patient
consentSessionSchema.statics.findByPatient = function (patientId) {
  return this.find({ patient: patientId }).sort({ createdAt: -1 });
};

// Static method to find consents granted to a user
consentSessionSchema.statics.findByGrantee = function (userId) {
  return this.find({ grantedTo: userId }).sort({ createdAt: -1 });
};

// Static method to find valid consents between patient and user
consentSessionSchema.statics.findValidConsent = function (patientId, userId) {
  return this.findOne({
    patient: patientId,
    grantedTo: userId,
    status: 'ACTIVE',
    expiresAt: { $gt: new Date() },
  });
};

// Static method to find expiring consents (within next 24 hours)
consentSessionSchema.statics.findExpiringSoon = function () {
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  return this.find({
    status: 'ACTIVE',
    expiresAt: { $gt: now, $lte: tomorrow },
  });
};

// Pre-save middleware for validation and auto-expiration
consentSessionSchema.pre('save', function (next) {
  // Auto-update status to EXPIRED if expiration date has passed
  if (this.expiresAt <= new Date() && this.status === 'ACTIVE') {
    this.status = 'EXPIRED';
  }

  // Validate that expiresAt is in the future for new documents
  if (this.isNew && this.expiresAt <= new Date()) {
    return next(new Error('Expiration date must be in the future'));
  }

  // Ensure revokedAt is set when status is REVOKED
  if (this.status === 'REVOKED' && !this.revokedAt) {
    this.revokedAt = new Date();
  }

  next();
});

const ConsentSession = mongoose.model('ConsentSession', consentSessionSchema);

export default ConsentSession;
