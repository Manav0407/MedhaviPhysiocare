const express = require('express');
const router = express.Router();
const {
  createBill, getAllBills, getBillById, getBillByAppointment,
  getMyBills, updateBillImage, deleteBill,
} = require('../controllers/billingController');
const { protect, adminOnly, patientOnly } = require('../middleware/authMiddleware');
const billImageUpload = require('../middleware/billImageUpload');

// Patient routes
router.get('/my', protect, patientOnly, getMyBills);
router.get('/appointment/:appointmentId', protect, getBillByAppointment);

// Admin routes
router.get('/', protect, adminOnly, getAllBills);
router.post('/', protect, adminOnly, billImageUpload, createBill);
router.put('/:id/image', protect, adminOnly, billImageUpload, updateBillImage);
router.get('/:id', protect, getBillById);
router.delete('/:id', protect, adminOnly, deleteBill);

module.exports = router;
