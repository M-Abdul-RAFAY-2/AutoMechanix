const express = require('express');
const router = express.Router();
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const { getReviews, createReview } = require('../controllers/reviewController');

router.get('/', getReviews);
router.post('/', protect, authorizeRoles('customer'), createReview);

module.exports = router;
