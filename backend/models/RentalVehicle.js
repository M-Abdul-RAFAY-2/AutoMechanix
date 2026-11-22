const mongoose = require('mongoose');

/**
 * RentalVehicle Schema
 * Represents fleet vehicles owned & managed by a Business Owner Hub
 * available for daily/weekly customer rentals or repair courtesy loaners.
 */
const rentalVehicleSchema = new mongoose.Schema(
  {
    workshop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Hub / Workshop owner reference is required'],
    },
    make: { type: String, required: true, trim: true },
    model: { type: String, required: true, trim: true },
    year: { type: Number, required: true, default: 2024 },
    trim: { type: String, trim: true, default: '' },
    category: {
      type: String,
      enum: ['Sedan', 'SUV', 'EV / Hybrid', 'Truck', 'Sports', 'Van', 'Compact'],
      default: 'Sedan',
    },
    licensePlate: { type: String, required: true, trim: true, uppercase: true },
    vin: { type: String, trim: true, uppercase: true, default: '' },
    color: { type: String, trim: true, default: 'Silver Metallic' },
    transmission: {
      type: String,
      enum: ['Automatic', 'Manual'],
      default: 'Automatic',
    },
    fuelType: {
      type: String,
      enum: ['Gasoline', 'Hybrid', 'Electric', 'Diesel'],
      default: 'Gasoline',
    },
    seats: { type: Number, default: 5, min: 2, max: 15 },
    mileage: { type: Number, default: 12000, min: 0 },
    dailyRate: { type: Number, required: true, min: 0 },
    weeklyRate: { type: Number, default: 0, min: 0 },
    securityDeposit: { type: Number, default: 250, min: 0 },
    image: { type: String, default: '/images/car-sedan.jpg' },
    features: {
      type: [String],
      default: ['Apple CarPlay', 'Backup Camera', 'Bluetooth', 'Keyless Entry'],
    },
    status: {
      type: String,
      enum: ['available', 'rented', 'in_maintenance', 'inspection_due'],
      default: 'available',
    },
    fuelLevel: { type: Number, default: 100, min: 0, max: 100 },
    nextServiceMileage: { type: Number, default: 20000 },
    lastInspectionDate: { type: String, default: '' },
    conditionNotes: { type: String, default: 'Clean interior & exterior. Ready for dispatch.' },
    rating: { type: Number, default: 4.9, min: 1, max: 5 },
    tripsCount: { type: Number, default: 12, min: 0 },
    isCourtesyLoaner: { type: Boolean, default: false },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('RentalVehicle', rentalVehicleSchema);
