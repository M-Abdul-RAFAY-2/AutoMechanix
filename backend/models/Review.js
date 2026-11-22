const mongoose = require('mongoose');

/**
 * Review Schema
 * Verified customer ratings & reviews for Workshops and Rental Vehicles.
 */
const reviewSchema = new mongoose.Schema(
  {
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    customerName: { type: String, required: true, trim: true },
    targetType: {
      type: String,
      enum: ['workshop', 'vehicle'],
      required: true,
    },
    targetId: { type: String, required: true },
    workshopId: { type: String, required: true },
    bookingId: { type: String, default: '' },
    rentalId: { type: String, default: '' },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, trim: true, default: '' },
    comment: { type: String, trim: true, default: '' },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Review', reviewSchema);
