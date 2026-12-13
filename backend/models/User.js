const mongoose = require('mongoose');

/**
 * User Schema
 * Supports Role A: 'business_owner' (Fleet & Mechanic Workshop Hub Operator)
 * Supports Role B: 'customer' (Vehicle Renter & Repair Customer)
 * Includes GeoJSON Point coordinates (2dsphere index) for spatial hub discovery.
 */
const savedVehicleSchema = new mongoose.Schema(
  {
    make: { type: String, trim: true, default: '' },
    model: { type: String, trim: true, default: '' },
    year: { type: Number, default: 2023 },
    licensePlate: { type: String, trim: true, default: '' },
    vin: { type: String, trim: true, default: '' },
    color: { type: String, trim: true, default: '' },
    mileage: { type: Number, default: 15000 },
    lastServiceDate: { type: String, default: '' },
  },
  { _id: true }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: 6,
    },
    role: {
      type: String,
      enum: ['business_owner', 'customer'],
      required: [true, 'User role (business_owner or customer) is required'],
      default: 'customer',
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    driverLicense: {
      number: { type: String, trim: true, default: '' },
      state: { type: String, trim: true, default: 'NY' },
      expiryDate: { type: String, default: '2029-12-31' },
      verified: { type: Boolean, default: false },
    },
    // Profile details specific to Role A: Business Owner (Fleet & Workshop Hub)
    workshopProfile: {
      workshopName: { type: String, trim: true, default: '' },
      description: { type: String, trim: true, default: '' },
      specialty: {
        type: String,
        trim: true,
        default: 'Full-Service Repair & Vehicle Rentals',
      },
      address: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, default: 'New York, NY' },
      openHours: { type: String, default: '08:00 AM - 06:00 PM' },
      bayCount: { type: Number, default: 4 },
      rating: { type: Number, default: 4.8, min: 1, max: 5 },
      reviewCount: { type: Number, default: 18 },
      isVerified: { type: Boolean, default: true },
      image: { type: String, default: '/images/workshop-apex.jpg' },
      offersRentals: { type: Boolean, default: true },
      offersRepairs: { type: Boolean, default: true },
      amenities: { type: [String], default: ['Courtesy Loaner Cars', 'Digital Inspections'] },
      location: {
        type: {
          type: String,
          enum: ['Point'],
          default: 'Point',
        },
        coordinates: {
          type: [Number],
          default: [-73.9851, 40.7589],
        },
      },
    },
    // Primary vehicle profile specific to Role B: Customer
    vehicleInfo: {
      make: { type: String, default: '' },
      model: { type: String, default: '' },
      year: { type: Number, default: 2022 },
      licensePlate: { type: String, default: '' },
    },
    // Multi-vehicle personal garage for Customer
    savedVehicles: {
      type: [savedVehicleSchema],
      default: [],
    },
    customerLocation: {
      address: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, default: '' },
      latitude: { type: Number, default: null },
      longitude: { type: Number, default: null },
    },
  },
  {
    timestamps: true,
  }
);

userSchema.index({ 'workshopProfile.location': '2dsphere' });

module.exports = mongoose.model('User', userSchema);
