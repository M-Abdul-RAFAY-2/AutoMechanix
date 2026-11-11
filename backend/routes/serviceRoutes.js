const express = require('express');
const router = express.Router();
const {
  getServiceItems,
  createServiceItem,
  updateServiceItem,
  deleteServiceItem,
} = require('../controllers/serviceController');

router.get('/', getServiceItems);
router.post('/', createServiceItem);
router.put('/:id', updateServiceItem);
router.delete('/:id', deleteServiceItem);

module.exports = router;
