import mongoose from 'mongoose';

const sessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true,
    },
    jwtId: {
      type: String,
      required: [true, 'JWT ID is required'],
      unique: true,
      trim: true,
      index: true,
    },
    expiresAt: {
      type: Date,
      required: [true, 'Expiration date is required'],
      index: true,
    },
    revoked: {
      type: Boolean,
      default: false,
      index: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      immutable: true,
      index: true,
    },
    // Additional useful fields
    ipAddress: {
      type: String,
      trim: true,
    },
    userAgent: {
      type: String,
      trim: true,
    },
    deviceInfo: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true, // Adds createdAt and updatedAt
    toJSON: {
      virtuals: true,
      transform: function (doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      virtuals: true,
    },
  }
);

// Compound indexes for common queries
sessionSchema.index({ userId: 1, revoked: 1 });
sessionSchema.index({ userId: 1, expiresAt: 1 });
sessionSchema.index({ jwtId: 1, revoked: 1 });

// Virtual to check if session is expired
sessionSchema.virtual('isExpired').get(function () {
  return new Date() > this.expiresAt;
});

// Virtual to check if session is valid
sessionSchema.virtual('isValid').get(function () {
  return !this.revoked && !this.isExpired;
});

// Instance method to revoke the session
sessionSchema.methods.revoke = async function () {
  this.revoked = true;
  return await this.save();
};

// Instance method to check if session is still valid
sessionSchema.methods.isSessionValid = function () {
  return !this.revoked && new Date() < this.expiresAt;
};

// Static method to find active sessions for a user
sessionSchema.statics.findActiveSessions = function (userId) {
  return this.find({
    userId,
    revoked: false,
    expiresAt: { $gt: new Date() },
  });
};

// Static method to find session by JWT ID
sessionSchema.statics.findByJwtId = function (jwtId) {
  return this.findOne({ jwtId });
};

// Static method to revoke all sessions for a user
sessionSchema.statics.revokeAllUserSessions = async function (userId) {
  return await this.updateMany(
    { userId, revoked: false },
    { $set: { revoked: true } }
  );
};

// Static method to revoke a specific session
sessionSchema.statics.revokeSession = async function (jwtId) {
  return await this.findOneAndUpdate(
    { jwtId },
    { $set: { revoked: true } },
    { new: true }
  );
};

// Static method to clean up expired sessions
sessionSchema.statics.cleanupExpiredSessions = async function () {
  const result = await this.deleteMany({
    expiresAt: { $lt: new Date() },
  });
  return result.deletedCount;
};

// Static method to clean up revoked sessions older than specified days
sessionSchema.statics.cleanupRevokedSessions = async function (daysOld = 30) {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - daysOld);
  
  const result = await this.deleteMany({
    revoked: true,
    createdAt: { $lt: cutoffDate },
  });
  return result.deletedCount;
};

// Pre-save middleware to validate expiration date
sessionSchema.pre('save', function (next) {
  if (this.isNew && this.expiresAt <= new Date()) {
    return next(new Error('Expiration date must be in the future'));
  }
  next();
});

// TTL index to automatically delete expired sessions after 7 days
// This helps keep the database clean
sessionSchema.index(
  { expiresAt: 1 },
  { 
    expireAfterSeconds: 7 * 24 * 60 * 60, // 7 days after expiration
  }
);

const Session = mongoose.model('Session', sessionSchema);

export default Session;
