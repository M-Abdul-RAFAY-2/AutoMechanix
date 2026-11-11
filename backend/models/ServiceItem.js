const mongoose = require('mongoose');

/**
 * ServiceItem Schema
 * Represents both Workshop Services (e.g., Oil Change, Filter Change, Alignment)
 * and Replacement Parts (e.g., Synthetic Oil 5W-30, OEM Oil Filter, Ceramic Brake Pads).
 */
const serviceItemSchema = new mongoose.Schema(
  {
    workshop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Workshop owner reference is required'],
    },
    name: {
      type: String,
      required: [true, 'Service or part name is required'],
      trim: true,
    },
    category: {
      type: String,
      enum: ['service', 'part'],
      required: [true, 'Category must be either service or part'],
      default: 'service',
    },
    subCategory: {
      type: String,
      trim: true,
      default: 'Maintenance',
    },
    sku: {
      type: String,
      trim: true,
      default: 'SRV-GEN-001',
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    price: {
      type: Number,
      required: [true, 'Displayable price is required'],
      min: [0, 'Price cannot be negative'],
    },
    estimatedDuration: {
      // Duration in minutes (primarily for services)
      type: Number,
      default: 45,
      min: 0,
    },
    stockQuantity: {
      // Inventory count (primarily for replacement parts)
      type: Number,
      default: 25,
      min: 0,
    },
    inStock: {
      type: Boolean,
      default: true,
    },
    warrantyMonths: {
      type: Number,
      default: 12,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('ServiceItem', serviceItemSchema);
