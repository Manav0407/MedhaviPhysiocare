const express = require('express');
const router = express.Router();
const { getAllPatients, getPatientById, updatePatient } = require('../controllers/patientController');
const { protect, adminOnly } = require('../middleware/authMiddleware');

router.get('/', protect, adminOnly, getAllPatients);
router.get('/:id', protect, adminOnly, getPatientById);
router.put('/:id', protect, adminOnly, updatePatient);

module.exports = router;
