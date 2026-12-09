const express = require('express');
const router = express.Router();
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const {
  getServiceItems,
  createServiceItem,
  updateServiceItem,
  adjustStock,
  deleteServiceItem,
} = require('../controllers/serviceController');

router.get('/', getServiceItems);
router.post('/', protect, authorizeRoles('business_owner'), createServiceItem);
router.put('/:id', protect, authorizeRoles('business_owner'), updateServiceItem);
router.patch('/:id/stock', protect, authorizeRoles('business_owner'), adjustStock);
router.delete('/:id', protect, authorizeRoles('business_owner'), deleteServiceItem);

module.exports = router;
