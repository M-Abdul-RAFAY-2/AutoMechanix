const mongoose = require('mongoose');

/**
 * Booking Schema (Repair Work Orders & Fleet Maintenance Orders)
 * Connects Customers (or internal Rental Fleet Vehicles) with Workshops.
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
    customerName: { type: String, required: true, trim: true },
    customerEmail: { type: String, required: true, trim: true },
    customerPhone: { type: String, trim: true, default: '' },
    workshop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Workshop reference is required'],
    },
    workshopName: { type: String, required: true, trim: true },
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
      vin: { type: String, default: '' },
      odometer: { type: Number, default: 0 },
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
    priority: {
      type: String,
      enum: ['normal', 'urgent', 'fleet_turnaround'],
      default: 'normal',
    },
    bayAssigned: { type: String, default: 'Bay 1' },
    assignedTechnician: { type: String, default: 'Master Tech' },
    mechanicNotes: { type: String, default: '' },
    paymentStatus: {
      type: String,
      enum: ['unpaid', 'paid'],
      default: 'unpaid',
    },
    isFleetMaintenance: { type: Boolean, default: false },
    fleetVehicleId: { type: String, default: '' },
    needsLoanerCar: { type: Boolean, default: false },
    linkedRentalId: { type: String, default: '' },
    diagnosticChecklist: [
      {
        area: { type: String },
        status: { type: String, enum: ['pass', 'attention', 'fail'], default: 'pass' },
        notes: { type: String, default: '' },
      },
    ],
    additionalWorkEstimate: {
      description: { type: String, default: '' },
      amount: { type: Number, default: 0 },
      status: {
        type: String,
        enum: ['none', 'pending_approval', 'approved', 'declined'],
        default: 'none',
      },
      requestedAt: { type: String, default: '' },
      respondedAt: { type: String, default: '' },
    },
    reviewed: { type: Boolean, default: false },
    messages: [
      {
        id: { type: String, required: true },
        bookingId: { type: String, default: '' },
        bookingCode: { type: String, default: '' },
        workshopId: { type: String, default: '' },
        customerId: { type: String, default: '' },
        senderId: { type: String, default: '' },
        senderName: { type: String, default: 'AutoMechanix User' },
        senderRole: {
          type: String,
          enum: ['customer', 'business_owner'],
          default: 'customer',
        },
        text: { type: String, required: true },
        timestamp: { type: String, required: true },
      },
    ],
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Booking', bookingSchema);
