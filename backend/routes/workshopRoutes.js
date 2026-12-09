const express = require('express');
const router = express.Router();
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const {
  getWorkshops,
  getWorkshopById,
  updateWorkshopProfile,
} = require('../controllers/workshopController');

router.get('/', getWorkshops);
router.put('/profile', protect, authorizeRoles('business_owner'), updateWorkshopProfile);
router.get('/:id', getWorkshopById);
router.put('/:id', protect, authorizeRoles('business_owner'), updateWorkshopProfile);

module.exports = router;
