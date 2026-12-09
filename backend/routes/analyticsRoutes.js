const express = require('express');
const router = express.Router();
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const { getOwnerAnalytics } = require('../controllers/analyticsController');

router.get('/owner/:workshopId', protect, authorizeRoles('business_owner'), getOwnerAnalytics);

module.exports = router;
