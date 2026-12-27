const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    slot: { type: mongoose.Schema.Types.ObjectId, ref: 'Slot', required: true },
    date: { type: Date, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    reason: { type: String, trim: true, maxlength: 100 },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'completed', 'cancelled'],
      default: 'pending',
    },
    actualSessionStartedAt: { type: Date, default: null },
    actualSessionEndedAt: { type: Date, default: null },
    sessionOverrideUsed: { type: Boolean, default: false },
    actualSessionDurationMinutes: { type: Number, default: null, min: 0 },
    completedAt: { type: Date, default: null },
    cancelledBy: { type: String, enum: ['patient', 'admin', null], default: null },
    cancellationReason: { type: String, trim: true, maxlength: 500 },
  },
  { timestamps: true }
);

appointmentSchema.index({ patient: 1, date: -1 });
appointmentSchema.index({ status: 1, date: -1 });

module.exports = mongoose.model('Appointment', appointmentSchema);
