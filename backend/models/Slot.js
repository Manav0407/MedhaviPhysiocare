const mongoose = require('mongoose');

const slotSchema = new mongoose.Schema(
  {
    date: { type: Date, required: true },
    startTime: { type: String, required: true }, // e.g. "09:00"
    endTime: { type: String, required: true },   // e.g. "09:30"
    isBooked: { type: Boolean, default: false },
    isBlocked: { type: Boolean, default: false }, // admin manually blocked
    bookedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

// Compound index to avoid duplicate slots
slotSchema.index({ date: 1, startTime: 1 }, { unique: true });

module.exports = mongoose.model('Slot', slotSchema);
