const mongoose = require('mongoose');

const inventorySchema = new mongoose.Schema(
  {
    productName: { type: String, required: true, trim: true },
    type: {
      type: String,
      required: true,
      enum: [
        'Exercise Equipment',
        'Electrotherapy',
        'Therapeutic Devices',
        'Assessment Tools',
        'Mobility Aids',
        'Other',
      ],
    },
    quantity: { type: Number, required: true, min: 0, default: 0 },
    cost: { type: Number, required: true, min: 0 },
    description: { type: String, trim: true },
    status: {
      type: String,
      enum: ['Available', 'Low Stock', 'Out of Stock'],
      default: 'Available',
    },
  },
  { timestamps: true }
);

// Auto-set status based on quantity before save
inventorySchema.pre('save', function (next) {
  if (this.quantity === 0) this.status = 'Out of Stock';
  else if (this.quantity <= 3) this.status = 'Low Stock';
  else this.status = 'Available';
  next();
});

module.exports = mongoose.model('Inventory', inventorySchema);
