const express = require('express');
const router = express.Router();
const {
  bookAppointment, getMyAppointments, getAllAppointments,
  updateStatus, startSession, endSession, cancelAppointment, getAppointmentById,
} = require('../controllers/appointmentController');
const { protect, adminOnly, patientOnly } = require('../middleware/authMiddleware');

router.post('/', protect, patientOnly, bookAppointment);
router.get('/my', protect, patientOnly, getMyAppointments);
router.get('/', protect, adminOnly, getAllAppointments);
router.get('/:id', protect, getAppointmentById);
router.put('/:id/status', protect, adminOnly, updateStatus);
router.put('/:id/start', protect, adminOnly, startSession);
router.put('/:id/end', protect, adminOnly, endSession);
router.put('/:id/cancel', protect, cancelAppointment);

module.exports = router;
