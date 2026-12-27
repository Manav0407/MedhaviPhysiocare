const express = require('express');
const router = express.Router();
const {
  getProfile, updateProfile,
  addEducation, removeEducation,
  addService, removeService,
  addTestimonial, removeTestimonial,
  uploadGoogleReviewImages, removeGoogleReviewImage,
} = require('../controllers/therapistProfileController');
const { protect, adminOnly } = require('../middleware/authMiddleware');
const reviewImageUpload = require('../middleware/reviewImageUpload');

// Public - landing page reads this
router.get('/', getProfile);

// Admin only
router.put('/', protect, adminOnly, updateProfile);
router.post('/education', protect, adminOnly, addEducation);
router.delete('/education/:index', protect, adminOnly, removeEducation);
router.post('/services', protect, adminOnly, addService);
router.delete('/services/:index', protect, adminOnly, removeService);
router.post('/testimonials', protect, adminOnly, addTestimonial);
router.delete('/testimonials/:index', protect, adminOnly, removeTestimonial);
router.post('/google-reviews/images', protect, adminOnly, reviewImageUpload, uploadGoogleReviewImages);
router.delete('/google-reviews/images/:index', protect, adminOnly, removeGoogleReviewImage);

module.exports = router;
