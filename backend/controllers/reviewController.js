const mongoose = require('mongoose');
const Review = require('../models/Review');
const User = require('../models/User');
const RentalVehicle = require('../models/RentalVehicle');
const Booking = require('../models/Booking');
const RentalBooking = require('../models/RentalBooking');
const { getDbStatus, memoryStore, persistMemoryStore } = require('../config/db');

// GET /api/reviews
const getReviews = async (req, res) => {
  try {
    const { workshopId, targetId, targetType } = req.query;
    const { isMongoConnected } = getDbStatus();

    let reviews = isMongoConnected
      ? await Review.find({}).sort({ createdAt: -1 }).lean()
      : [...(memoryStore.reviews || [])];

    if (workshopId) {
      reviews = reviews.filter((r) => String(r.workshopId) === String(workshopId));
    }
    if (targetId) {
      reviews = reviews.filter((r) => String(r.targetId) === String(targetId));
    }
    if (targetType) {
      reviews = reviews.filter((r) => r.targetType === targetType);
    }

    return res.json({
      success: true,
      count: reviews.length,
      reviews,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch reviews.',
      error: error.message,
    });
  }
};

// POST /api/reviews
const createReview = async (req, res) => {
  try {
    const {
      customerId,
      customerName = 'Verified Customer',
      targetType = 'workshop',
      targetId,
      workshopId,
      bookingId = '',
      rentalId = '',
      rating = 5,
      title = '',
      comment = '',
    } = req.body;

    if (!targetId || !workshopId || !rating) {
      return res.status(400).json({
        success: false,
        message: 'Target ID, workshop ID, and rating are required.',
      });
    }

    const numericRating = Math.min(5, Math.max(1, Number(rating) || 5));
    const { isMongoConnected } = getDbStatus();

    const payload = {
      customer: customerId || '673200000000000000000201',
      customerName,
      targetType: targetType === 'vehicle' ? 'vehicle' : 'workshop',
      targetId: String(targetId),
      workshopId: String(workshopId),
      bookingId: String(bookingId || ''),
      rentalId: String(rentalId || ''),
      rating: numericRating,
      title: title.trim() || `${numericRating}-Star Experience`,
      comment: comment.trim(),
    };

    let createdReview;
    if (isMongoConnected) {
      createdReview = await Review.create(payload);

      if (bookingId) {
        await Booking.findByIdAndUpdate(bookingId, { reviewed: true });
      }
      if (rentalId) {
        await RentalBooking.findByIdAndUpdate(rentalId, { reviewed: true });
      }

      // Recalculate target rating
      if (payload.targetType === 'vehicle') {
        const veh = await RentalVehicle.findById(targetId);
        if (veh) {
          const newAvg = Number(
            (((veh.rating || 4.8) * 10 + numericRating) / 11).toFixed(1)
          );
          veh.rating = Math.min(5, newAvg);
          await veh.save();
        }
      }
      const shop = await User.findById(workshopId);
      if (shop && shop.workshopProfile) {
        const count = Number(shop.workshopProfile.reviewCount || 10);
        const avg = Number(shop.workshopProfile.rating || 4.8);
        shop.workshopProfile.reviewCount = count + 1;
        shop.workshopProfile.rating = Number(
          ((avg * count + numericRating) / (count + 1)).toFixed(1)
        );
        await shop.save();
      }
    } else {
      createdReview = {
        _id: new mongoose.Types.ObjectId().toString(),
        ...payload,
        createdAt: new Date().toISOString(),
      };
      memoryStore.reviews.unshift(createdReview);

      if (bookingId) {
        const b = memoryStore.bookings.find((item) => String(item._id) === String(bookingId));
        if (b) b.reviewed = true;
      }
      if (rentalId) {
        const r = (memoryStore.rentalBookings || []).find(
          (item) => String(item._id) === String(rentalId)
        );
        if (r) r.reviewed = true;
      }
      if (payload.targetType === 'vehicle') {
        const veh = (memoryStore.rentalVehicles || []).find(
          (v) => String(v._id) === String(targetId)
        );
        if (veh) {
          veh.rating = Number(
            Math.min(5, ((veh.rating || 4.8) * 10 + numericRating) / 11).toFixed(1)
          );
        }
      }
      const shop = memoryStore.users.find((u) => String(u._id) === String(workshopId));
      if (shop && shop.workshopProfile) {
        const count = Number(shop.workshopProfile.reviewCount || 10);
        const avg = Number(shop.workshopProfile.rating || 4.8);
        shop.workshopProfile.reviewCount = count + 1;
        shop.workshopProfile.rating = Number(
          ((avg * count + numericRating) / (count + 1)).toFixed(1)
        );
      }
      persistMemoryStore();
    }

    return res.status(201).json({
      success: true,
      message: 'Thank you! Your verified review has been published.',
      review: createdReview,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to publish review.',
      error: error.message,
    });
  }
};

module.exports = {
  getReviews,
  createReview,
};
