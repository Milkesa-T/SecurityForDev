const mongoose = require('mongoose');

const diningSessionSchema = new mongoose.Schema({
  sessionId: { type: String, required: true, unique: true },
  tableNumber: { type: Number, required: true },
  tableUuid: { type: String, required: true },
  status: {
    type: String,
    enum: ['PENDING_APPROVAL', 'OPEN', 'BILL_SETTLED', 'CLOSED'],
    default: 'PENDING_APPROVAL',
  },
  guestToken: { type: String, required: true },
  guestName: { type: String, default: 'Guest' },
  branchId: { type: String, default: 'addis-main' },
  billRequested: { type: Boolean, default: false },
  paymentMethod: { type: String, default: null },
  feedbackRating: { type: Number, default: null },
  feedbackComment: { type: String, default: '' },
  idleTimeoutMinutes: { type: Number, default: 30 },
  createdAt: { type: Date, default: Date.now },
  approvedAt: { type: Date, default: null },
  lastActivityAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
  settledAt: { type: Date, default: null },
  closedAt: { type: Date, default: null },
});

module.exports = mongoose.model('DiningSession', diningSessionSchema);
