const mongoose = require('mongoose');

const menuItemSchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: { type: String, default: '' },
  price: { type: Number, required: true },
  category: { type: String, default: 'Main' },
  dietaryTags: { type: [String], default: [] },
  imageUrl: { type: String, default: '' },
  available: { type: Boolean, default: true },
});

module.exports = mongoose.model('MenuItem', menuItemSchema);
