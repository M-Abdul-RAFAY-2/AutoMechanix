const mongoose = require('mongoose');

/**
 * RentalBooking Schema
 * Manages vehicle rental reservations, pickup/return inspections,
 * insurance tiers, add-ons, damage reporting, and courtesy loaner links.
 */
const rentalBookingSchema = new mongoose.Schema(
  {
    rentalCode: {
      type: String,
      required: true,
      unique: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    customerName: { type: String, required: true, trim: true },
    customerEmail: { type: String, required: true, trim: true },
    customerPhone: { type: String, trim: true, default: '' },
    driverLicenseNumber: { type: String, trim: true, default: '' },
    workshop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    workshopName: { type: String, required: true, trim: true },
    vehicle: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RentalVehicle',
      required: true,
    },
    vehicleSnapshot: {
      make: { type: String, default: '' },
      model: { type: String, default: '' },
      year: { type: Number, default: 2024 },
      licensePlate: { type: String, default: '' },
      category: { type: String, default: 'Sedan' },
      image: { type: String, default: '/images/car-sedan.jpg' },
      dailyRate: { type: Number, default: 75 },
      transmission: { type: String, default: 'Automatic' },
      fuelType: { type: String, default: 'Gasoline' },
    },
    pickupDate: { type: String, required: true },
    returnDate: { type: String, required: true },
    pickupTime: { type: String, default: '09:00 AM' },
    returnTime: { type: String, default: '05:00 PM' },
    days: { type: Number, required: true, min: 1 },
    insurancePlan: {
      type: String,
      enum: ['basic', 'standard', 'premium'],
      default: 'standard',
    },
    insuranceCost: { type: Number, default: 0 },
    addOns: [
      {
        id: { type: String },
        name: { type: String },
        pricePerDay: { type: Number, default: 0 },
        total: { type: Number, default: 0 },
      },
    ],
    addOnsCost: { type: Number, default: 0 },
    subtotal: { type: Number, required: true, min: 0 },
    discountAmount: { type: Number, default: 0 },
    depositAmount: { type: Number, default: 250 },
    damageFee: { type: Number, default: 0 },
    totalPrice: { type: Number, required: true, min: 0 },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'deposit_held', 'refunded'],
      default: 'paid',
    },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'active', 'returned', 'overdue', 'cancelled'],
      default: 'confirmed',
    },
    linkedRepairBookingId: { type: String, default: '' },
    pickupInspection: {
      odometer: { type: Number, default: null },
      fuelLevel: { type: Number, default: null },
      exteriorCondition: { type: String, default: '' },
      notes: { type: String, default: '' },
      checkedAt: { type: String, default: '' },
    },
    returnInspection: {
      odometer: { type: Number, default: null },
      fuelLevel: { type: Number, default: null },
      exteriorCondition: { type: String, default: '' },
      damageReported: { type: Boolean, default: false },
      damageFee: { type: Number, default: 0 },
      notes: { type: String, default: '' },
      checkedAt: { type: String, default: '' },
    },
    customerNotes: { type: String, default: '' },
    staffNotes: { type: String, default: '' },
    reviewed: { type: Boolean, default: false },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('RentalBooking', rentalBookingSchema);
