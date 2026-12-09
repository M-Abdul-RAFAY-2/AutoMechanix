const express = require('express');
const router = express.Router();
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const {
  getRentals,
  createRental,
  updateRentalStatus,
  checkoutRental,
  checkinRental,
} = require('../controllers/rentalController');

router.get('/', getRentals);
router.post('/', protect, authorizeRoles('customer', 'business_owner'), createRental);
router.patch(
  '/:id/status',
  protect,
  authorizeRoles('customer', 'business_owner'),
  updateRentalStatus
);
router.put(
  '/:id',
  protect,
  authorizeRoles('customer', 'business_owner'),
  updateRentalStatus
);
router.post('/:id/checkout', protect, authorizeRoles('business_owner'), checkoutRental);
router.post('/:id/checkin', protect, authorizeRoles('business_owner'), checkinRental);

module.exports = router;
