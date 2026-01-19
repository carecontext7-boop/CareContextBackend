import mongoose from 'mongoose';

const otpSchema = new mongoose.Schema(
  {
    healthId: {
      type: String,
      required: [true, 'Health ID is required'],
      index: true,
    },
    otpHash: {
      type: String,
      required: [true, 'OTP hash is required'],
    },
    purpose: {
      type: String,
      enum: ['CLAIM_ACCOUNT', 'PASSWORD_RESET', 'VERIFY_PHONE', 'SELF_REGISTER'],
      required: [true, 'OTP purpose is required'],
      index: true,
    },
    expiresAt: {
      type: Date,
      required: [true, 'Expiration time is required'],
      index: true,
    },
    verified: {
      type: Boolean,
      default: false,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    attempts: {
      type: Number,
      default: 0,
    },
    maxAttempts: {
      type: Number,
      default: 5,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for efficient querying
otpSchema.index({ healthId: 1, purpose: 1, verified: 1 });
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // Auto-delete expired OTPs

// Instance method to check if OTP is expired
otpSchema.methods.isExpired = function () {
  return Date.now() > this.expiresAt;
};

// Instance method to check if max attempts reached
otpSchema.methods.hasMaxAttemptsReached = function () {
  return this.attempts >= this.maxAttempts;
};

// Instance method to increment attempts
otpSchema.methods.incrementAttempts = async function () {
  this.attempts += 1;
  return await this.save();
};

// Instance method to mark as verified
otpSchema.methods.markAsVerified = async function () {
  this.verified = true;
  this.verifiedAt = new Date();
  return await this.save();
};

// Static method to find valid OTP
otpSchema.statics.findValidOTP = async function (healthId, purpose) {
  return await this.findOne({
    healthId,
    purpose,
    verified: false,
    expiresAt: { $gt: new Date() },
  }).sort({ createdAt: -1 }); // Get the most recent one
};

// Static method to invalidate all previous OTPs
otpSchema.statics.invalidatePreviousOTPs = async function (healthId, purpose) {
  return await this.updateMany(
    {
      healthId,
      purpose,
      verified: false,
    },
    {
      $set: { verified: true },
    }
  );
};

const OTP = mongoose.model('OTP', otpSchema);

export default OTP;
