const express = require('express');
const router = express.Router();
const {
  createExercise,
  getAllExercises,
  getMyExercises,
  updateExercise,
  setExerciseAccess,
  deleteExercise,
} = require('../controllers/exerciseController');
const { protect, adminOnly, patientOnly } = require('../middleware/authMiddleware');
const exerciseUpload = require('../middleware/exerciseUpload');

router.get('/my', protect, patientOnly, getMyExercises);
router.get('/', protect, adminOnly, getAllExercises);
router.post('/', protect, adminOnly, exerciseUpload, createExercise);
router.put('/:id', protect, adminOnly, exerciseUpload, updateExercise);
router.put('/:id/access/:patientId', protect, adminOnly, setExerciseAccess);
router.delete('/:id', protect, adminOnly, deleteExercise);

module.exports = router;
