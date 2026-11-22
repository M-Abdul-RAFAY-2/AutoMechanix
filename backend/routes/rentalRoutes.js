const express = require('express');
const router = express.Router();
const {
  getRentals,
  createRental,
  updateRentalStatus,
  checkoutRental,
  checkinRental,
} = require('../controllers/rentalController');

router.get('/', getRentals);
router.post('/', createRental);
router.patch('/:id/status', updateRentalStatus);
router.put('/:id', updateRentalStatus);
router.post('/:id/checkout', checkoutRental);
router.post('/:id/checkin', checkinRental);

module.exports = router;
