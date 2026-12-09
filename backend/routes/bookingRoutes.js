const express = require('express');
const router = express.Router();
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const {
  getBookings,
  getWorkshopAvailability,
  createBooking,
  updateBookingStatus,
  respondToEstimate,
} = require('../controllers/bookingController');

router.get('/', getBookings);
router.get('/availability', getWorkshopAvailability);
router.post('/', protect, authorizeRoles('customer', 'business_owner'), createBooking);
router.patch(
  '/:id/status',
  protect,
  authorizeRoles('customer', 'business_owner'),
  updateBookingStatus
);
router.patch('/:id/estimate-response', protect, authorizeRoles('customer'), respondToEstimate);
router.put(
  '/:id',
  protect,
  authorizeRoles('customer', 'business_owner'),
  updateBookingStatus
);

module.exports = router;
