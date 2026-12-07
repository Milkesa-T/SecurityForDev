const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  displayName: { type: String, required: true },
  // Stored plaintext for legacy/vulnerable demo mode; passwordHash holds bcrypt hash for SECURE_AUTH/SECURE_NOSQL
  password: { type: String, required: true },
  passwordHash: { type: String, required: true },
  role: { type: String, default: 'waiter' },
  roleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Role' },
  branchId: { type: String, default: 'addis-main' },
  totpSecret: { type: String, default: null },
  totpEnabled: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('User', userSchema);
