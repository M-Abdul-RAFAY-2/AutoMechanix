const express = require('express');
const router = express.Router();
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const {
  getVehicles,
  createVehicle,
  updateVehicle,
  deleteVehicle,
  sendVehicleToMaintenance,
} = require('../controllers/vehicleController');

router.get('/', getVehicles);
router.post('/', protect, authorizeRoles('business_owner'), createVehicle);
router.put('/:id', protect, authorizeRoles('business_owner'), updateVehicle);
router.delete('/:id', protect, authorizeRoles('business_owner'), deleteVehicle);
router.post(
  '/:id/send-to-maintenance',
  protect,
  authorizeRoles('business_owner'),
  sendVehicleToMaintenance
);

module.exports = router;
