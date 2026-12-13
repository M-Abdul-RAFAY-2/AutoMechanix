const express = require('express');
const router = express.Router();
const {
  getLocationByIp,
  reverseGeocode,
  searchAddress,
} = require('../controllers/locationController');

router.get('/ip', getLocationByIp);
router.get('/reverse', reverseGeocode);
router.get('/search', searchAddress);

module.exports = router;
