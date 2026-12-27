const express = require('express');
const router = express.Router();
const {
  getAllInventory,
  getInventoryById,
  createInventoryItem,
  updateInventoryItem,
  deleteInventoryItem,
  seedInventory,
} = require('../controllers/inventoryController');
const { protect, adminOnly } = require('../middleware/authMiddleware');

router.post('/seed', protect, adminOnly, seedInventory);
router.get('/', protect, adminOnly, getAllInventory);
router.get('/:id', protect, adminOnly, getInventoryById);
router.post('/', protect, adminOnly, createInventoryItem);
router.put('/:id', protect, adminOnly, updateInventoryItem);
router.delete('/:id', protect, adminOnly, deleteInventoryItem);

module.exports = router;
