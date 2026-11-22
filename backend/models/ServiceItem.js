const mongoose = require('mongoose');

/**
 * ServiceItem Schema
 * Represents Workshop Repair Services & OEM Replacement Parts Inventory.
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
      type: Number,
      default: 45,
      min: 0,
    },
    stockQuantity: {
      type: Number,
      default: 25,
      min: 0,
    },
    lowStockThreshold: {
      type: Number,
      default: 10,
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
    supplier: {
      type: String,
      trim: true,
      default: 'OEM Direct Supply',
    },
    image: {
      type: String,
      default: '/images/service-oil.jpg',
    },
    isPopular: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('ServiceItem', serviceItemSchema);
