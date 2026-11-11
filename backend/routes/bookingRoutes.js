const express = require('express');
const router = express.Router();
const {
  getBookings,
  getWorkshopAvailability,
  createBooking,
  updateBookingStatus,
} = require('../controllers/bookingController');

router.get('/', getBookings);
router.get('/availability', getWorkshopAvailability);
router.post('/', createBooking);
router.patch('/:id/status', updateBookingStatus);
router.put('/:id', updateBookingStatus);

module.exports = router;
