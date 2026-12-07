const mongoose = require('mongoose');

const tableSchema = new mongoose.Schema({
  tableNumber: { type: Number, required: true, unique: true },
  uuid: { type: String, required: true, unique: true },
  label: { type: String, required: true },
  branchId: { type: String, default: 'addis-main' },
});

module.exports = mongoose.model('Table', tableSchema);
