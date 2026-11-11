const mongoose = require('mongoose');

/**
 * User Schema
 * Supports Role A: 'business_owner' (Mechanic Workshop Admin)
 * Supports Role B: 'customer' (Vehicle Owner)
 * Includes GeoJSON Point coordinates (2dsphere index) for workshop spatial queries.
 */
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
    // Profile details specific to Role A: Business Owner (Workshop Admin)
    workshopProfile: {
      workshopName: {
        type: String,
        trim: true,
        default: '',
      },
      description: {
        type: String,
        trim: true,
        default: '',
      },
      specialty: {
        type: String,
        trim: true,
        default: 'General Repair & Diagnostics',
      },
      address: {
        type: String,
        trim: true,
        default: '',
      },
      city: {
        type: String,
        trim: true,
        default: 'New York, NY',
      },
      openHours: {
        type: String,
        default: '08:00 AM - 06:00 PM',
      },
      bayCount: {
        type: Number,
        default: 4,
      },
      rating: {
        type: Number,
        default: 4.8,
        min: 1,
        max: 5,
      },
      reviewCount: {
        type: Number,
        default: 18,
      },
      isVerified: {
        type: Boolean,
        default: true,
      },
      // GeoJSON Point for spatial / proximity queries
      location: {
        type: {
          type: String,
          enum: ['Point'],
          default: 'Point',
        },
        coordinates: {
          // [longitude, latitude]
          type: [Number],
          default: [-73.9851, 40.7589],
        },
      },
    },
    // Vehicle profile specific to Role B: Customer
    vehicleInfo: {
      make: { type: String, default: '' },
      model: { type: String, default: '' },
      year: { type: Number, default: 2022 },
      licensePlate: { type: String, default: '' },
    },
  },
  {
    timestamps: true,
  }
);

// 2dsphere index on workshop coordinates for geolocation spatial queries
userSchema.index({ 'workshopProfile.location': '2dsphere' });

module.exports = mongoose.model('User', userSchema);
