const mongoose = require('mongoose');

const exerciseMediaSchema = new mongoose.Schema({
  mediaType: { type: String, enum: ['image', 'video'], required: true },
  publicId: { type: String, required: true },
  url: { type: String, required: true },
  format: { type: String },
  bytes: { type: Number },
  originalName: { type: String },
}, { _id: false });

const exerciseSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    media: {
      type: [exerciseMediaSchema],
      validate: {
        validator: value => value.length > 0,
        message: 'At least one exercise photo or video is required',
      },
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

exerciseSchema.index({ isActive: 1, createdAt: -1 });

module.exports = mongoose.model('Exercise', exerciseSchema);
