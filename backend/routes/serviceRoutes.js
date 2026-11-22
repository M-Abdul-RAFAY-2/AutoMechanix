const express = require('express');
const router = express.Router();
const {
  getServiceItems,
  createServiceItem,
  updateServiceItem,
  adjustStock,
  deleteServiceItem,
} = require('../controllers/serviceController');

router.get('/', getServiceItems);
router.post('/', createServiceItem);
router.put('/:id', updateServiceItem);
router.patch('/:id/stock', adjustStock);
router.delete('/:id', deleteServiceItem);

module.exports = router;
