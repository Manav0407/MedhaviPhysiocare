const mongoose = require('mongoose');

const exerciseAccessSchema = new mongoose.Schema(
  {
    exercise: { type: mongoose.Schema.Types.ObjectId, ref: 'Exercise', required: true },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    hasAccess: { type: Boolean, default: true },
    grantedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    grantedAt: { type: Date, default: Date.now },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

exerciseAccessSchema.index({ exercise: 1, patient: 1 }, { unique: true });
exerciseAccessSchema.index({ patient: 1, hasAccess: 1 });

module.exports = mongoose.model('ExerciseAccess', exerciseAccessSchema);
