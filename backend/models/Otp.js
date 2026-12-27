const mongoose = require('mongoose');

const otpSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  email: { type: String, required: true, lowercase: true, trim: true },
  purpose: {
    type: String,
    enum: ['registration', 'reset', 'admin-secondary-email'],
    required: true,
    default: 'registration',
  },
  otpHash: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true },
  createdAt: { type: Date, default: Date.now },
});

// TTL index: MongoDB auto-removes docs after expiresAt
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
// Index for fast lookups by email
otpSchema.index({ email: 1, purpose: 1 });

module.exports = mongoose.model('Otp', otpSchema);
