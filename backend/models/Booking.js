const mongoose = require('mongoose');

/**
 * Booking Schema
 * Connects Customers (Role B) with Business Owners / Workshops (Role A)
 * for scheduled vehicle service appointments and replacement parts orders.
 */
const bookingSchema = new mongoose.Schema(
  {
    bookingCode: {
      type: String,
      required: true,
      unique: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Customer reference is required'],
    },
    customerName: {
      type: String,
      required: true,
      trim: true,
    },
    customerEmail: {
      type: String,
      required: true,
      trim: true,
    },
    customerPhone: {
      type: String,
      trim: true,
      default: '',
    },
    workshop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Workshop reference is required'],
    },
    workshopName: {
      type: String,
      required: true,
      trim: true,
    },
    serviceItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ServiceItem',
    },
    items: [
      {
        serviceItem: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'ServiceItem',
        },
        name: { type: String, required: true },
        category: { type: String, enum: ['service', 'part'], default: 'service' },
        sku: { type: String, default: '' },
        price: { type: Number, required: true },
        quantity: { type: Number, default: 1, min: 1 },
      },
    ],
    // Format: YYYY-MM-DD for accurate day-level dashboard aggregation
    scheduledDate: {
      type: String,
      required: [true, 'Scheduled date (YYYY-MM-DD) is required'],
    },
    timeSlot: {
      type: String,
      required: [true, 'Time slot is required'],
    },
    vehicleDetails: {
      make: { type: String, required: true, default: 'Toyota' },
      model: { type: String, required: true, default: 'Camry' },
      year: { type: Number, default: 2022 },
      licensePlate: { type: String, default: '' },
      notes: { type: String, default: '' },
    },
    totalPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'in_progress', 'completed', 'cancelled'],
      default: 'confirmed',
    },
    bayAssigned: {
      type: String,
      default: 'Bay 1',
    },
    mechanicNotes: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Booking', bookingSchema);
