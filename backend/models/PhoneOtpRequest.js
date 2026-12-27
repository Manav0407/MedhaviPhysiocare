const mongoose = require('mongoose');

const phoneOtpRequestSchema = new mongoose.Schema({
  phone: { type: String, required: true },
  purpose: { type: String, enum: ['registration', 'login'], required: true },
  expiresAt: { type: Date, required: true },
  createdAt: { type: Date, default: Date.now },
});

phoneOtpRequestSchema.index({ phone: 1, purpose: 1 }, { unique: true });
phoneOtpRequestSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('PhoneOtpRequest', phoneOtpRequestSchema);
