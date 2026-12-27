const express = require('express');
const router = express.Router();
const { addNote, getNotesByPatient, getNoteByAppointment, updateNote } = require('../controllers/noteController');
const { protect, adminOnly } = require('../middleware/authMiddleware');
const treatmentDocumentUpload = require('../middleware/treatmentDocumentUpload');

router.post('/', protect, adminOnly, treatmentDocumentUpload, addNote);
router.get('/patient/:patientId', protect, adminOnly, getNotesByPatient);
router.get('/appointment/:appointmentId', protect, getNoteByAppointment);
router.put('/:id', protect, adminOnly, updateNote);

module.exports = router;
