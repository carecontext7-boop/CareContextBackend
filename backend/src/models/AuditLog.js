import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: 'actorModel',
      required: [true, 'Actor ID is required'],
      index: true,
    },
    actorModel: {
      type: String,
      default: 'User',
      enum: ['User', 'Patient'],
    },
    actionType: {
      type: String,
      required: [true, 'Action type is required'],
      enum: {
        values: [
          'CREATE_PATIENT',
          'UPDATE_PATIENT',
          'DELETE_PATIENT',
          'CREATE_VISIT',
          'UPDATE_VISIT',
          'COMPLETE_VISIT',
          'CREATE_USER',
          'UPDATE_USER',
          'DELETE_USER',
          'LOGIN',
          'LOGOUT',
          'SELF_REGISTER',
        ],
        message: '{VALUE} is not a valid action type',
      },
      index: true,
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, 'Target ID is required'],
      index: true,
    },
    targetType: {
      type: String,
      required: [true, 'Target type is required'],
      enum: {
        values: ['User', 'Patient', 'Visit', 'Session'],
        message: '{VALUE} is not a valid target type',
      },
      index: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    timestamp: {
      type: Date,
      default: Date.now,
      immutable: true,
      index: true,
    },
    ipAddress: {
      type: String,
      trim: true,
    },
    userAgent: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: false, // Using custom timestamp field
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

// Indexes for better query performance
auditLogSchema.index({ actorId: 1, timestamp: -1 });
auditLogSchema.index({ targetId: 1, timestamp: -1 });
auditLogSchema.index({ actionType: 1, timestamp: -1 });
auditLogSchema.index({ targetType: 1, timestamp: -1 });
auditLogSchema.index({ timestamp: -1 }); // For recent logs

// Compound indexes for common queries
auditLogSchema.index({ actorId: 1, actionType: 1, timestamp: -1 });
auditLogSchema.index({ targetId: 1, targetType: 1, timestamp: -1 });

// Static method to create audit log
auditLogSchema.statics.createLog = async function ({
  actorId,
  actorModel = 'User',
  actionType,
  targetId,
  targetType,
  metadata = {},
  ipAddress = null,
  userAgent = null,
}) {
  try {
    const log = new this({
      actorId,
      actorModel,
      actionType,
      targetId,
      targetType,
      metadata,
      ipAddress,
      userAgent,
    });
    await log.save();
    return log;
  } catch (error) {
    console.error('Error creating audit log:', error);
    // Don't throw error - audit log failure shouldn't break the main operation
    return null;
  }
};

// Static method to find logs by actor
auditLogSchema.statics.findByActor = function (actorId, limit = 50) {
  return this.find({ actorId })
    .sort({ timestamp: -1 })
    .limit(limit)
    .populate('actorId', 'name email role');
};

// Static method to find logs by target
auditLogSchema.statics.findByTarget = function (targetId, limit = 50) {
  return this.find({ targetId })
    .sort({ timestamp: -1 })
    .limit(limit)
    .populate('actorId', 'name email role');
};

// Static method to find logs by action type
auditLogSchema.statics.findByActionType = function (actionType, limit = 50) {
  return this.find({ actionType })
    .sort({ timestamp: -1 })
    .limit(limit)
    .populate('actorId', 'name email role');
};

// Static method to find recent logs
auditLogSchema.statics.findRecent = function (limit = 50) {
  return this.find()
    .sort({ timestamp: -1 })
    .limit(limit)
    .populate('actorId', 'name email role');
};

const AuditLog = mongoose.model('AuditLog', auditLogSchema);

export default AuditLog;
