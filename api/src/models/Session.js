const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema({
  sid: { type: String, required: true, unique: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  username: { type: String, default: null },
  role: { type: String, default: 'guest' },
  branchId: { type: String, default: 'addis-main' },
  diningSessionId: { type: String, default: null },
  csrfToken: { type: String, required: true },
  revoked: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
});

module.exports = mongoose.model('Session', sessionSchema);
