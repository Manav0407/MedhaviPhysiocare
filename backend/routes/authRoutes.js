const express = require('express');
const router = express.Router();
const {
  googleAuth, sendOtp, register, login,
  sendPhoneOtp, registerWithPhone, loginWithPhone,
  refreshTokenHandler, logout,
  forgotPassword, resetPassword,
  sendSecondaryAdminEmailOtpHandler, setSecondaryAdminEmail,
  getMe, updateProfile, changePassword,
} = require('../controllers/authController');
const { protect, adminOnly } = require('../middleware/authMiddleware');
const { issueCsrfToken } = require('../middleware/csrfMiddleware');
const { sensitiveAuthLimiter } = require('../middleware/rateLimiters');

router.get('/csrf', issueCsrfToken);
router.post('/google', sensitiveAuthLimiter, googleAuth);
router.post('/send-otp', sensitiveAuthLimiter, sendOtp);
router.post('/register', sensitiveAuthLimiter, register);
router.post('/login', sensitiveAuthLimiter, login);
router.post('/phone/send-otp', sensitiveAuthLimiter, sendPhoneOtp);
router.post('/phone/register', sensitiveAuthLimiter, registerWithPhone);
router.post('/phone/login', sensitiveAuthLimiter, loginWithPhone);
router.post('/refresh', refreshTokenHandler);
router.post('/logout', logout);
router.post('/forgot-password', sensitiveAuthLimiter, forgotPassword);
router.post('/reset-password', sensitiveAuthLimiter, resetPassword);
router.post('/admin/secondary-email/send-otp', sensitiveAuthLimiter, protect, adminOnly, sendSecondaryAdminEmailOtpHandler);
router.put('/admin/secondary-email', sensitiveAuthLimiter, protect, adminOnly, setSecondaryAdminEmail);
router.get('/me', protect, getMe);
router.put('/profile', protect, updateProfile);
router.put('/change-password', protect, changePassword);

module.exports = router;
