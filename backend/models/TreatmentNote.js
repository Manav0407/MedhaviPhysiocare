const mongoose = require('mongoose');

const documentSchema = new mongoose.Schema({
  mediaType: String,
  publicId: { type: String, required: true },
  url: { type: String, required: true },
  format: String,
  bytes: Number,
  originalName: String,
}, { _id: false });

const treatmentNoteSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', required: true },
    admin: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Session notes (SOAP fields retained only for legacy records)
    subjective: { type: String },   // Patient's reported symptoms
    objective: { type: String },    // Clinical findings
    assessment: { type: String },   // Diagnosis/assessment
    plan: { type: String },         // Treatment plan
    sessionNotes: { type: String }, // General notes
    nextSession: { type: String },  // Recommendations for next session
    potSheet: { type: documentSchema, default: null },
    reassessmentSheet: { type: documentSchema, default: null },
    attachments: [{ type: String }], // Legacy file URLs
  },
  { timestamps: true }
);

treatmentNoteSchema.index({ patient: 1, createdAt: -1 });
treatmentNoteSchema.index({ appointment: 1 }, { unique: true });

module.exports = mongoose.model('TreatmentNote', treatmentNoteSchema);
