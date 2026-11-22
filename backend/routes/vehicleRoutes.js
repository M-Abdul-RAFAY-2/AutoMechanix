const express = require('express');
const router = express.Router();
const {
  getVehicles,
  createVehicle,
  updateVehicle,
  deleteVehicle,
  sendVehicleToMaintenance,
} = require('../controllers/vehicleController');

router.get('/', getVehicles);
router.post('/', createVehicle);
router.put('/:id', updateVehicle);
router.delete('/:id', deleteVehicle);
router.post('/:id/send-to-maintenance', sendVehicleToMaintenance);

module.exports = router;
