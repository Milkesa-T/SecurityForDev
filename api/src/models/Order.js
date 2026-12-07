const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema(
  {
    menuItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem' },
    name: { type: String, required: true },
    price: { type: Number, required: true },
    quantity: { type: Number, required: true },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema({
  tableNumber: { type: Number, required: true },
  sessionId: { type: String, default: null },
  items: { type: [orderItemSchema], required: true },
  total: { type: Number, required: true },
  note: { type: String, default: '' },
  status: {
    type: String,
    enum: ['PLACED', 'PREPARING', 'READY', 'SERVED', 'PAID', 'REFUNDED'],
    default: 'PLACED',
  },
  branchId: { type: String, default: 'addis-main' },
  isFlagOrder: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Order', orderSchema);
