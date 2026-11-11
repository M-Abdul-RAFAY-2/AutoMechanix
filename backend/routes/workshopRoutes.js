const express = require('express');
const router = express.Router();
const {
  getWorkshops,
  getWorkshopById,
  updateWorkshopProfile,
} = require('../controllers/workshopController');

router.get('/', getWorkshops);
router.put('/profile', updateWorkshopProfile);
router.get('/:id', getWorkshopById);
router.put('/:id', updateWorkshopProfile);

module.exports = router;
