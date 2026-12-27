const express = require('express');
const router = express.Router();
const { getSlotsByDate, getAllSlots, createSlots, toggleBlockSlot, deleteSlot } = require('../controllers/slotController');
const { protect, adminOnly, patientOnly } = require('../middleware/authMiddleware');

router.get('/', protect, patientOnly, getSlotsByDate);
router.get('/all', protect, adminOnly, getAllSlots); // admin only
router.post('/', protect, adminOnly, createSlots);
router.put('/:id/block', protect, adminOnly, toggleBlockSlot);
router.delete('/:id', protect, adminOnly, deleteSlot);

module.exports = router;
