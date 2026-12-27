const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, lowercase: true, trim: true },
    secondaryAdminEmail: { type: String, lowercase: true, trim: true },
    secondaryAdminGoogleId: { type: String },
    password: { type: String, minlength: 8 }, // optional for Google-auth users
    googleId: { type: String },               // populated for Google sign-in users
    avatar: { type: String },                 // Google profile picture URL
    phone: { type: String, trim: true },
    phoneVerified: { type: Boolean, default: false },
    role: { type: String, enum: ['patient', 'admin'], default: 'patient' },
    dateOfBirth: { type: Date },
    gender: { type: String, enum: ['male', 'female', 'other'] },
    occupation: { type: String, trim: true },
    address: { type: String },
    medicalHistory: { type: String },
    emergencyContact: {
      name: { type: String },
      phone: { type: String },
      relation: { type: String },
    },
    isActive: { type: Boolean, default: true },
    tokenVersion: { type: Number, default: 0, select: false },
  },
  { timestamps: true }
);

userSchema.index(
  { email: 1 },
  { unique: true, partialFilterExpression: { email: { $type: 'string' } } }
);
userSchema.index(
  { secondaryAdminEmail: 1 },
  { unique: true, partialFilterExpression: { secondaryAdminEmail: { $type: 'string' } } }
);
userSchema.index(
  { secondaryAdminGoogleId: 1 },
  { unique: true, partialFilterExpression: { secondaryAdminGoogleId: { $type: 'string' } } }
);
userSchema.index(
  { phone: 1 },
  { unique: true, partialFilterExpression: { phoneVerified: true } }
);

// Hash password before saving (only if password is set and modified)
userSchema.pre('save', async function (next) {
  if (!this.password || !this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Compare password (returns false if user has no password, e.g. Google-only accounts)
userSchema.methods.matchPassword = async function (enteredPassword) {
  if (!this.password) return false;
  return await bcrypt.compare(enteredPassword, this.password);
};

userSchema.index({ role: 1, createdAt: -1 });

module.exports = mongoose.model('User', userSchema);
