const express = require('express');
const router = express.Router();
const { getOwnerAnalytics } = require('../controllers/analyticsController');

router.get('/owner/:workshopId', getOwnerAnalytics);

module.exports = router;
