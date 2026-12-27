const mongoose = require('mongoose');

const lineItemSchema = new mongoose.Schema({
  description: { type: String, required: true, trim: true },
  equipment: { type: mongoose.Schema.Types.ObjectId, ref: 'Inventory', default: null },
  quantity: { type: Number, required: true, min: 1, default: 1 },
  unitPrice: { type: Number, required: true, min: 0 },
  total: { type: Number, required: true, min: 0 },
}, { _id: false });

const billImageSchema = new mongoose.Schema({
  mediaType: { type: String, enum: ['image'], default: 'image' },
  publicId: { type: String, required: true },
  url: { type: String, required: true },
  format: String,
  bytes: Number,
  originalName: String,
}, { _id: false });

const sessionBillSchema = new mongoose.Schema(
  {
    appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', required: true, unique: true },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    billImage: { type: billImageSchema, default: null },
    lineItems: [lineItemSchema],
    sessionSummary: { type: String, trim: true }, // Admin notes on what was done
    totalAmount: { type: Number, required: true, min: 0, default: 0 },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'partial'],
      default: 'pending',
    },
    paidAmount: { type: Number, default: 0, min: 0 },
    paymentMethod: {
      type: String,
      enum: ['cash', 'card', 'upi', 'bank_transfer', 'other', ''],
      default: '',
    },
    paidAt: { type: Date },
    notes: { type: String, trim: true }, // Internal payment notes
  },
  { timestamps: true }
);

// Auto-compute totalAmount from lineItems
sessionBillSchema.pre('save', function (next) {
  this.totalAmount = this.lineItems.reduce((sum, item) => sum + item.total, 0);
  if (this.paymentStatus === 'paid') {
    this.paidAmount = this.totalAmount;
    if (!this.paidAt) this.paidAt = new Date();
  }
  next();
});

sessionBillSchema.index({ patient: 1, createdAt: -1 });
sessionBillSchema.index({ paymentStatus: 1, createdAt: -1 });

module.exports = mongoose.model('SessionBill', sessionBillSchema);
