const mongoose = require('mongoose');

const ALL_PERMISSIONS = [
  'orders:read',
  'orders:update_status',
  'orders:mark_paid',
  'orders:refund',
  'sessions:approve',
  'sessions:close',
  'menu:create',
  'menu:update',
  'menu:delete',
  'menu:import_image',
  'reports:read',
  'users:manage',
  'roles:manage',
  'logs:read',
];

const roleSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  description: { type: String, default: '' },
  permissions: { type: [String], default: [] },
  branchId: { type: String, default: 'addis-main' },
  isSystemAdmin: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

const Role = mongoose.model('Role', roleSchema);
module.exports = { Role, ALL_PERMISSIONS };
