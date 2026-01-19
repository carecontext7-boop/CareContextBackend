import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters long'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/,
        'Please provide a valid email address',
      ],
    },
    passwordHash: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters long'],
      select: false, // Don't include password in queries by default
    },
    role: {
      type: String,
      enum: {
        values: ['ADMIN', 'DOCTOR', 'SYS_ADMIN', 'PATIENT'],
        message: '{VALUE} is not a valid role',
      },
      required: [true, 'Role is required'],
      default: 'DOCTOR',
    },
    patientProfile: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      default: null,
      // Only used when role is PATIENT
    },
    orgId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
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
        // Remove sensitive fields when converting to JSON
        delete ret.passwordHash;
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
userSchema.index({ email: 1 });
userSchema.index({ role: 1 });
userSchema.index({ orgId: 1 });
userSchema.index({ patientProfile: 1 });
userSchema.index({ isActive: 1 });

// Virtual field for user's full display info
userSchema.virtual('displayInfo').get(function () {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    isActive: this.isActive,
  };
});

// Instance method to check if user is admin
userSchema.methods.isAdmin = function () {
  return this.role === 'ADMIN' || this.role === 'SYS_ADMIN';
};

// Instance method to check if user is system admin
userSchema.methods.isSysAdmin = function () {
  return this.role === 'SYS_ADMIN';
};

// Instance method to check if user is patient
userSchema.methods.isPatient = function () {
  return this.role === 'PATIENT';
};

// Static method to find active users
userSchema.statics.findActive = function () {
  return this.find({ isActive: true });
};

// Static method to find users by role
userSchema.statics.findByRole = function (role) {
  return this.find({ role, isActive: true });
};

// Pre-save middleware example (if you want to add any logic before saving)
userSchema.pre('save', function (next) {
  // You can add custom logic here before saving
  // For example, logging, validation, etc.
  next();
});

const User = mongoose.model('User', userSchema);

export default User;
