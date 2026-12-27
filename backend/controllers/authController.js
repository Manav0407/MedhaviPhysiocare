const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const Otp = require('../models/Otp');
const AuthSession = require('../models/AuthSession');
const PhoneOtpRequest = require('../models/PhoneOtpRequest');
const {
  sendOtpEmail,
  sendPasswordResetEmail,
  sendSecondaryAdminEmailOtp,
} = require('../utils/mailer');
const { getCookieOptions } = require('../utils/cookieConfig');
const {
  normalizePhone,
  isPhoneVerificationConfigured,
  sendPhoneVerification,
  checkPhoneVerification,
} = require('../utils/phoneAuth');

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// ─── Token helpers ────────────────────────────────────────────────────────────

const generateAccessToken = user =>
  jwt.sign(
    { id: user._id, tokenVersion: user.tokenVersion || 0 },
    process.env.JWT_SECRET,
    { expiresIn: '15m' }
  );

const generateRefreshToken = (id) =>
  jwt.sign(
    { id, jti: crypto.randomUUID() },
    process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );

const hashRefreshToken = (token) =>
  crypto.createHash('sha256').update(token).digest('hex');

const COOKIE_OPTIONS = getCookieOptions();

const serializeUser = (user, token) => ({
  _id: user._id,
  name: user.name,
  email: user.email || '',
  role: user.role,
  avatar: user.avatar || null,
  phone: user.phone || '',
  phoneVerified: Boolean(user.phoneVerified),
  dateOfBirth: user.dateOfBirth || null,
  occupation: user.occupation || '',
  gender: user.gender || '',
  address: user.address || '',
  medicalHistory: user.medicalHistory || '',
  emergencyContact: user.emergencyContact || { name: '', phone: '', relation: '' },
  hasPassword: Boolean(user.password),
  ...(user.role === 'admin' ? { secondaryAdminEmail: user.secondaryAdminEmail || '' } : {}),
  ...(token ? { token } : {}),
});

const findUserByEmailOrSecondaryAdminEmail = email => User.findOne({
  $or: [{ email }, { role: 'admin', secondaryAdminEmail: email }],
});

const isValidBirthDate = value => {
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date <= new Date();
};

const createRefreshSession = async (userId, refreshToken) => {
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  return AuthSession.create({
    user: userId,
    tokenHash: hashRefreshToken(refreshToken),
    expiresAt,
  });
};

/**
 * Set both tokens as HttpOnly cookies AND return accessToken in JSON
 * so the frontend can also store a non-sensitive copy for role/name display.
 */
const sendTokenResponse = async (res, user, statusCode = 200) => {
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user._id);

  await createRefreshSession(user._id, refreshToken);

  res.cookie('accessToken', accessToken, {
    ...COOKIE_OPTIONS,
    maxAge: 15 * 60 * 1000, // 15 minutes
  });
  res.cookie('refreshToken', refreshToken, {
    ...COOKIE_OPTIONS,
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });

  res.status(statusCode).json(serializeUser(user, accessToken));
};

// ─── Password strength validator ──────────────────────────────────────────────

const validatePasswordStrength = (password) => {
  if (!password || password.length < 8)
    return 'Password must be at least 8 characters long.';
  if (!/[A-Z]/.test(password))
    return 'Password must contain at least one uppercase letter.';
  if (!/[a-z]/.test(password))
    return 'Password must contain at least one lowercase letter.';
  if (!/[0-9]/.test(password))
    return 'Password must contain at least one number.';
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password))
    return 'Password must contain at least one special character.';
  return null;
};

/** Secure 6-digit numeric OTP */
const generateOtp = () => String(Math.floor(100000 + crypto.randomInt(900000)));

// ─── Google Auth ──────────────────────────────────────────────────────────────

// @desc  Sign in / Sign up with Google (Pure ID Token verification)
// @route POST /api/auth/google
const googleAuth = async (req, res, next) => {
  try {
    const { credential } = req.body;
    if (!credential)
      return res.status(400).json({ message: 'Google ID token (credential) is required' });

    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    const { sub: googleId, email, email_verified: emailVerified, name, picture } = payload;

    if (emailVerified !== true)
      return res.status(401).json({ message: 'Google email must be verified before signing in.' });

    if (!email)
      return res.status(400).json({ message: 'Could not retrieve email from Google account' });

    const normalizedEmail = email.toLowerCase().trim();
    let user = await User.findOne({ email: normalizedEmail }).select('+tokenVersion');
    let isSecondaryAdminSignIn = false;
    if (!user) {
      user = await User.findOne({
        role: 'admin',
        secondaryAdminEmail: normalizedEmail,
      }).select('+tokenVersion');
      isSecondaryAdminSignIn = Boolean(user);
    }

    if (user) {
      if (!user.isActive)
        return res.status(403).json({ message: 'Account deactivated. Contact admin.' });
      if (isSecondaryAdminSignIn && user.secondaryAdminGoogleId
        && user.secondaryAdminGoogleId !== googleId)
        return res.status(401).json({ message: 'This admin email is linked to a different Google account.' });
      if (isSecondaryAdminSignIn && !user.secondaryAdminGoogleId) {
        const linkedIdentity = await User.findOne({
          _id: { $ne: user._id },
          $or: [{ googleId }, { secondaryAdminGoogleId: googleId }],
        });
        if (linkedIdentity)
          return res.status(409).json({ message: 'This Google account is already linked to another user.' });
        user.secondaryAdminGoogleId = googleId;
        if (picture && !user.avatar) user.avatar = picture;
        await user.save();
      } else if (!isSecondaryAdminSignIn && !user.googleId) {
        user.googleId = googleId;
        if (picture && !user.avatar) user.avatar = picture;
        await user.save();
      }
    } else {
      if (process.env.ADMIN_EMAIL && normalizedEmail === process.env.ADMIN_EMAIL.toLowerCase())
        return res.status(403).json({ message: 'This email cannot be used for patient registration.' });
      user = await User.create({ name, email: normalizedEmail, googleId, avatar: picture, role: 'patient' });
    }

    await sendTokenResponse(res, user);
  } catch (error) {
    const authError = new Error('Google authentication failed. Please try again.', { cause: error });
    authError.statusCode = 401;
    next(authError);
  }
};

// ─── OTP ──────────────────────────────────────────────────────────────────────

// @desc  Send OTP to email for registration
// @route POST /api/auth/send-otp
const sendOtp = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: 'Email is required' });

    const normalizedEmail = email.toLowerCase().trim();

    const existingUser = await findUserByEmailOrSecondaryAdminEmail(normalizedEmail);
    if (!existingUser && process.env.ADMIN_EMAIL && normalizedEmail === process.env.ADMIN_EMAIL.toLowerCase())
      return res.status(403).json({ message: 'This email cannot be used for registration.' });
    if (existingUser)
      return res.json({ message: 'If this email is eligible for registration, a verification OTP has been sent.' });

    // Rate-limit: max 1 OTP per 60 seconds
    const recentOtp = await Otp.findOne({ email: normalizedEmail, purpose: 'registration' }).sort({ createdAt: -1 });
    if (recentOtp) {
      const secondsAgo = (Date.now() - new Date(recentOtp.createdAt).getTime()) / 1000;
      if (secondsAgo < 60)
        return res.status(429).json({ message: `Please wait ${Math.ceil(60 - secondsAgo)}s before requesting another OTP.` });
    }

    await Otp.deleteMany({ email: normalizedEmail, purpose: 'registration' });

    const otp = generateOtp();
    const salt = await bcrypt.genSalt(10);
    const otpHash = await bcrypt.hash(otp, salt);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    await Otp.create({ email: normalizedEmail, purpose: 'registration', otpHash, expiresAt });
    await sendOtpEmail(normalizedEmail, otp);

    res.json({ message: `OTP sent to ${normalizedEmail}. Valid for 5 minutes.` });
  } catch (error) {
    error.statusCode = 503;
    error.message = 'Unable to send OTP right now. Please try again later.';
    next(error);
  }
};

// @desc Send a Twilio Verify OTP for phone registration or login
// @route POST /api/auth/phone/send-otp
const sendPhoneOtp = async (req, res, next) => {
  try {
    const { phone, purpose } = req.body;
    if (!['registration', 'login'].includes(purpose))
      return res.status(400).json({ message: 'Purpose must be registration or login' });

    const normalizedPhone = normalizePhone(phone);
    if (!normalizedPhone)
      return res.status(400).json({ message: 'Enter a valid phone number including country code' });
    if (!isPhoneVerificationConfigured()) {
      return res.status(503).json({
        message: 'Phone OTP is not configured on the server. Configure Twilio Verify to enable phone sign-in.',
      });
    }

    const existingUser = await User.findOne({
      phone: normalizedPhone,
      phoneVerified: true,
    }).select('_id');
    const eligible = purpose === 'registration' ? !existingUser : Boolean(existingUser);
    const genericMessage = 'If this phone number is eligible, a verification code has been sent.';
    if (!eligible) return res.json({ message: genericMessage });

    const recentRequest = await PhoneOtpRequest.findOne({
      phone: normalizedPhone,
      purpose,
    });
    if (recentRequest) {
      const secondsAgo = (Date.now() - recentRequest.createdAt.getTime()) / 1000;
      if (secondsAgo < 60) {
        return res.status(429).json({
          message: `Please wait ${Math.ceil(60 - secondsAgo)}s before requesting another code.`,
        });
      }
    }

    await sendPhoneVerification(normalizedPhone);
    const now = new Date();
    await PhoneOtpRequest.findOneAndUpdate(
      { phone: normalizedPhone, purpose },
      {
        $set: {
          createdAt: now,
          expiresAt: new Date(now.getTime() + 10 * 60 * 1000),
        },
      },
      { upsert: true, new: true, runValidators: true }
    );

    res.json({ message: genericMessage });
  } catch (error) {
    req.log?.error(
      { twilioCode: error.code, twilioStatus: error.status },
      'Twilio Verify failed to send phone OTP'
    );
    return res.status(503).json({
      message: 'Phone verification is unavailable. Check the Twilio Verify configuration and try again.',
    });
  }
};

const verifyPhoneCode = async (phone, otp) => {
  if (!/^\d{4,10}$/.test(String(otp || ''))) return false;
  try {
    return await checkPhoneVerification(phone, String(otp));
  } catch (error) {
    if (error.statusCode === 503) throw error;
    return false;
  }
};

// @desc Register a patient using verified phone OTP
// @route POST /api/auth/phone/register
const registerWithPhone = async (req, res, next) => {
  try {
    const { name, phone, otp } = req.body;
    if (typeof name !== 'string' || !name.trim() || !phone || !otp)
      return res.status(400).json({ message: 'Name, phone number and OTP are required' });

    const normalizedPhone = normalizePhone(phone);
    if (!normalizedPhone)
      return res.status(400).json({ message: 'Enter a valid phone number including country code' });

    const exists = await User.exists({ phone: normalizedPhone, phoneVerified: true });
    if (exists)
      return res.status(409).json({ message: 'Unable to create this account. Please sign in instead.' });

    if (!(await verifyPhoneCode(normalizedPhone, otp)))
      return res.status(400).json({ message: 'Invalid or expired verification code' });

    const user = await User.create({
      name: name.trim(),
      phone: normalizedPhone,
      phoneVerified: true,
    });
    await PhoneOtpRequest.deleteOne({ phone: normalizedPhone, purpose: 'registration' });
    await sendTokenResponse(res, user, 201);
  } catch (error) {
    if (error.code === 11000) {
      error.statusCode = 409;
      error.message = 'Unable to create this account. Please sign in instead.';
    }
    next(error);
  }
};

// @desc Passwordless login using verified phone OTP
// @route POST /api/auth/phone/login
const loginWithPhone = async (req, res, next) => {
  try {
    const { phone, otp } = req.body;
    const normalizedPhone = normalizePhone(phone);
    if (!normalizedPhone || !otp)
      return res.status(400).json({ message: 'Valid phone number and OTP are required' });

    const user = await User.findOne({
      phone: normalizedPhone,
      phoneVerified: true,
    }).select('+tokenVersion');
    if (!user || !(await verifyPhoneCode(normalizedPhone, otp)))
      return res.status(401).json({ message: 'Invalid or expired verification code' });
    if (!user.isActive)
      return res.status(403).json({ message: 'Account deactivated. Contact admin.' });

    await PhoneOtpRequest.deleteOne({ phone: normalizedPhone, purpose: 'login' });
    await sendTokenResponse(res, user);
  } catch (error) {
    next(error);
  }
};

// ─── Register ─────────────────────────────────────────────────────────────────

// @desc  Register patient (requires OTP verification)
// @route POST /api/auth/register
const register = async (req, res, next) => {
  try {
    const { name, email, password, phone, dateOfBirth, gender, address, otp } = req.body;
    if (!name || !email || !password || !otp)
      return res.status(400).json({ message: 'Name, email, password and OTP are required' });

    const pwdError = validatePasswordStrength(password);
    if (pwdError) return res.status(400).json({ message: pwdError });
    if (dateOfBirth && !isValidBirthDate(dateOfBirth))
      return res.status(400).json({ message: 'Date of birth must be a valid past date' });

    const normalizedEmail = email.toLowerCase().trim();

    if (process.env.ADMIN_EMAIL && normalizedEmail === process.env.ADMIN_EMAIL.toLowerCase())
      return res.status(403).json({ message: 'This email cannot be used for registration.' });

    const exists = await findUserByEmailOrSecondaryAdminEmail(normalizedEmail);
    if (exists) return res.status(400).json({ message: 'Unable to complete registration. Please check your details or login.' });

    const otpRecord = await Otp.findOne({ email: normalizedEmail, purpose: 'registration' });
    if (!otpRecord)
      return res.status(400).json({ message: 'No OTP found for this email. Please request a new one.' });
    if (new Date() > otpRecord.expiresAt) {
      await Otp.deleteOne({ _id: otpRecord._id });
      return res.status(400).json({ message: 'OTP has expired. Please request a new one.' });
    }

    const isMatch = await bcrypt.compare(otp, otpRecord.otpHash);
    if (!isMatch) {
      const updatedOtp = await Otp.findOneAndUpdate(
        { _id: otpRecord._id, attempts: { $lt: 5 } },
        { $inc: { attempts: 1 } },
        { new: true }
      );
      if (!updatedOtp || updatedOtp.attempts >= 5) {
        await Otp.deleteOne({ _id: otpRecord._id });
        return res.status(400).json({ message: 'Too many invalid attempts. OTP invalidated. Please request a new one.' });
      }
      return res.status(400).json({ message: `Invalid OTP. ${5 - updatedOtp.attempts} attempt(s) remaining.` });
    }

    await Otp.deleteOne({ _id: otpRecord._id });
    const user = await User.create({ name, email: normalizedEmail, password, phone, dateOfBirth, gender, address });
    await sendTokenResponse(res, user, 201);
  } catch (error) {
    next(error);
  }
};

// ─── Login ────────────────────────────────────────────────────────────────────

// @desc  Login user (patient or admin)
// @route POST /api/auth/login
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ message: 'Email and password are required' });

    const normalizedEmail = email.toLowerCase().trim();
    const user = await findUserByEmailOrSecondaryAdminEmail(normalizedEmail).select('+tokenVersion');
    const isSecondaryAdminLogin = user?.role === 'admin'
      && user.secondaryAdminEmail === normalizedEmail;
    if (user?.role === 'admin' && user.googleId && !isSecondaryAdminLogin)
      return res.status(401).json({ message: 'Invalid email or password' });
    if (!user || !(await user.matchPassword(password)))
      return res.status(401).json({ message: 'Invalid email or password' });

    if (!user.isActive)
      return res.status(403).json({ message: 'Account deactivated. Contact admin.' });

    await sendTokenResponse(res, user);
  } catch (error) {
    next(error);
  }
};

// ─── Refresh Token ────────────────────────────────────────────────────────────

// @desc  Issue new access token using refresh cookie
// @route POST /api/auth/refresh
const refreshTokenHandler = async (req, res, next) => {
  try {
    const token = req.cookies?.refreshToken;
    if (!token)
      return res.status(401).json({ message: 'No refresh token' });

    const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET);
    const session = await AuthSession.findOne({
      user: decoded.id,
      tokenHash: hashRefreshToken(token),
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    }).populate({ path: 'user', select: '+tokenVersion' });

    if (!session || !session.user || !session.user.isActive) {
      await AuthSession.updateMany(
        { user: decoded.id, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
      return res.status(401).json({ message: 'Invalid refresh token' });
    }

    const user = session.user;
    const newRefreshToken = generateRefreshToken(user._id);
    const newSession = await createRefreshSession(user._id, newRefreshToken);

    session.revokedAt = new Date();
    session.replacedBy = newSession._id;
    await session.save();

    const accessToken = generateAccessToken(user);
    res.cookie('accessToken', accessToken, {
      ...COOKIE_OPTIONS,
      maxAge: 15 * 60 * 1000,
    });
    res.cookie('refreshToken', newRefreshToken, {
      ...COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.json(serializeUser(user, accessToken));
  } catch (error) {
    const authError = new Error('Refresh token expired or invalid. Please login again.', { cause: error });
    authError.statusCode = 401;
    next(authError);
  }
};

// ─── Logout ───────────────────────────────────────────────────────────────────

// @desc  Clear auth cookies
// @route POST /api/auth/logout
const logout = async (req, res, next) => {
  try {
    const token = req.cookies?.refreshToken;
    if (token) {
      const tokenHash = hashRefreshToken(token);
      await AuthSession.updateMany(
        { $or: [{ tokenHash }, { user: req.user?._id }] },
        { $set: { revokedAt: new Date() } }
      );
    } else if (req.user?._id) {
      await AuthSession.updateMany(
        { user: req.user._id, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
    }

    res.clearCookie('accessToken', COOKIE_OPTIONS);
    res.clearCookie('refreshToken', COOKIE_OPTIONS);
    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    res.clearCookie('accessToken', COOKIE_OPTIONS);
    res.clearCookie('refreshToken', COOKIE_OPTIONS);
    error.message = 'Logout completed with a server-side cleanup warning.';
    next(error);
  }
};

// ─── Forgot / Reset Password ──────────────────────────────────────────────────

// @desc  Send OTP for password reset
// @route POST /api/auth/forgot-password
const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: 'Email is required' });

    const normalizedEmail = email.toLowerCase().trim();
    const user = await findUserByEmailOrSecondaryAdminEmail(normalizedEmail).select('+tokenVersion');
    const genericResponse = 'If this email is registered, a reset OTP has been sent.';
    const googleAdminPrimaryEmail = user?.role === 'admin'
      && user.googleId
      && user.email === normalizedEmail;
    // Always return success to prevent user enumeration
    if (!user || googleAdminPrimaryEmail) {
      await bcrypt.hash(generateOtp(), await bcrypt.genSalt(10));
      return res.json({ message: genericResponse });
    }

    // Rate-limit: max 1 per 60 seconds
    const recent = await Otp.findOne({ email: normalizedEmail, purpose: 'reset' }).sort({ createdAt: -1 });
    if (recent) {
      const secondsAgo = (Date.now() - new Date(recent.createdAt).getTime()) / 1000;
      if (secondsAgo < 60)
        return res.json({ message: genericResponse });
    }

    await Otp.deleteMany({ email: normalizedEmail, purpose: 'reset' });

    const otp = generateOtp();
    const salt = await bcrypt.genSalt(10);
    const otpHash = await bcrypt.hash(otp, salt);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await Otp.create({ email: normalizedEmail, purpose: 'reset', otpHash, expiresAt });
    await sendPasswordResetEmail(normalizedEmail, otp);

    res.json({ message: genericResponse });
  } catch (error) {
    error.statusCode = 503;
    error.message = 'Unable to send a reset OTP right now. Please try again later.';
    next(error);
  }
};

// @desc  Reset password using OTP
// @route POST /api/auth/reset-password
const resetPassword = async (req, res, next) => {
  try {
    const { email, otp, newPassword } = req.body;
    if (!email || !otp || !newPassword)
      return res.status(400).json({ message: 'Email, OTP and new password are required' });

    const pwdError = validatePasswordStrength(newPassword);
    if (pwdError) return res.status(400).json({ message: pwdError });

    const normalizedEmail = email.toLowerCase().trim();
    const otpRecord = await Otp.findOne({ email: normalizedEmail, purpose: 'reset' });
    if (!otpRecord)
      return res.status(400).json({ message: 'No OTP found. Please request a new one.' });
    if (new Date() > otpRecord.expiresAt) {
      await Otp.deleteOne({ _id: otpRecord._id });
      return res.status(400).json({ message: 'OTP has expired. Please request a new one.' });
    }

    const isMatch = await bcrypt.compare(otp, otpRecord.otpHash);
    if (!isMatch) {
      const updatedOtp = await Otp.findOneAndUpdate(
        { _id: otpRecord._id, attempts: { $lt: 5 } },
        { $inc: { attempts: 1 } },
        { new: true }
      );
      if (!updatedOtp || updatedOtp.attempts >= 5) {
        await Otp.deleteOne({ _id: otpRecord._id });
        return res.status(400).json({ message: 'Too many invalid attempts. OTP invalidated.' });
      }
      return res.status(400).json({ message: `Invalid OTP. ${5 - updatedOtp.attempts} attempt(s) remaining.` });
    }

    await Otp.deleteOne({ _id: otpRecord._id });

    const user = await findUserByEmailOrSecondaryAdminEmail(normalizedEmail).select('+tokenVersion');
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.role === 'admin' && user.googleId && user.email === normalizedEmail)
      return res.status(400).json({ message: 'Password reset is available through the admin email only.' });

    user.password = newPassword;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    await AuthSession.updateMany(
      { user: user._id, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );

    res.json({ message: 'Password reset successfully. Please login with your new password.' });
  } catch (error) {
    next(error);
  }
};

// @desc Send an OTP to verify the password-only secondary admin email
// @route POST /api/auth/admin/secondary-email/send-otp
const sendSecondaryAdminEmailOtpHandler = async (req, res, next) => {
  try {
    const { email } = req.body || {};
    if (typeof email !== 'string' || !email.trim())
      return res.status(400).json({ message: 'Email is required' });

    const normalizedEmail = email.toLowerCase().trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail))
      return res.status(400).json({ message: 'Enter a valid email address' });

    const user = await User.findById(req.user._id);
    if (!user || user.role !== 'admin')
      return res.status(403).json({ message: 'Access denied: admins only' });
    if (normalizedEmail === user.email)
      return res.status(400).json({ message: 'The admin email must differ from the Google sign-in email.' });

    const emailOwner = await User.findOne({
      $or: [{ email: normalizedEmail }, { secondaryAdminEmail: normalizedEmail }],
    });
    if (emailOwner && emailOwner._id.toString() !== user._id.toString())
      return res.status(409).json({ message: 'That email is already in use by another account.' });

    const recentOtp = await Otp.findOne({
      user: user._id,
      email: normalizedEmail,
      purpose: 'admin-secondary-email',
    }).sort({ createdAt: -1 });
    if (recentOtp) {
      const secondsAgo = (Date.now() - recentOtp.createdAt.getTime()) / 1000;
      if (secondsAgo < 60)
        return res.status(429).json({
          message: `Please wait ${Math.ceil(60 - secondsAgo)}s before requesting another code.`,
        });
    }

    await Otp.deleteMany({
      user: user._id,
      email: normalizedEmail,
      purpose: 'admin-secondary-email',
    });
    const otp = generateOtp();
    const salt = await bcrypt.genSalt(10);
    const otpHash = await bcrypt.hash(otp, salt);
    await Otp.create({
      user: user._id,
      email: normalizedEmail,
      purpose: 'admin-secondary-email',
      otpHash,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    });

    try {
      await sendSecondaryAdminEmailOtp(normalizedEmail, otp);
    } catch (error) {
      await Otp.deleteMany({
        user: user._id,
        email: normalizedEmail,
        purpose: 'admin-secondary-email',
      });
      error.statusCode = 503;
      error.message = 'Unable to send the verification code right now. Please try again later.';
      return next(error);
    }

    res.json({ message: 'Verification code sent. It expires in 5 minutes.' });
  } catch (error) {
    next(error);
  }
};

// @desc Set the verified secondary admin email and password
// @route PUT /api/auth/admin/secondary-email
const setSecondaryAdminEmail = async (req, res, next) => {
  try {
    const { email, otp, newPassword } = req.body || {};
    if (typeof email !== 'string' || !email.trim() || !otp || !newPassword)
      return res.status(400).json({ message: 'Email, verification code and password are required' });

    const normalizedEmail = email.toLowerCase().trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail))
      return res.status(400).json({ message: 'Enter a valid email address' });
    if (!/^\d{6}$/.test(String(otp)))
      return res.status(400).json({ message: 'Enter the 6-digit verification code' });

    const pwdError = validatePasswordStrength(newPassword);
    if (pwdError) return res.status(400).json({ message: pwdError });

    const user = await User.findById(req.user._id).select('+tokenVersion');
    if (!user || user.role !== 'admin')
      return res.status(403).json({ message: 'Access denied: admins only' });
    if (normalizedEmail === user.email)
      return res.status(400).json({ message: 'The admin email must differ from the Google sign-in email.' });

    const otpRecord = await Otp.findOne({
      user: req.user._id,
      email: normalizedEmail,
      purpose: 'admin-secondary-email',
    });
    if (!otpRecord)
      return res.status(400).json({ message: 'No verification code found. Request a new code.' });
    if (new Date() > otpRecord.expiresAt) {
      await Otp.deleteOne({ _id: otpRecord._id });
      return res.status(400).json({ message: 'The verification code has expired. Request a new code.' });
    }

    if (!(await bcrypt.compare(String(otp), otpRecord.otpHash))) {
      const updatedOtp = await Otp.findOneAndUpdate(
        { _id: otpRecord._id, attempts: { $lt: 5 } },
        { $inc: { attempts: 1 } },
        { new: true }
      );
      if (!updatedOtp || updatedOtp.attempts >= 5) {
        await Otp.deleteOne({ _id: otpRecord._id });
        return res.status(400).json({ message: 'Too many invalid attempts. Request a new code.' });
      }
      return res.status(400).json({ message: `Invalid code. ${5 - updatedOtp.attempts} attempt(s) remaining.` });
    }

    const emailOwner = await User.findOne({
      $or: [{ email: normalizedEmail }, { secondaryAdminEmail: normalizedEmail }],
    });
    if (emailOwner && emailOwner._id.toString() !== user._id.toString())
      return res.status(409).json({ message: 'That email is already in use by another account.' });

    if (user.secondaryAdminEmail !== normalizedEmail) {
      user.secondaryAdminEmail = normalizedEmail;
      user.secondaryAdminGoogleId = undefined;
    }
    user.password = newPassword;
    await user.save();
    await Otp.deleteOne({ _id: otpRecord._id });

    res.json({
      message: 'Admin email verified and password login enabled.',
      secondaryAdminEmail: normalizedEmail,
      hasPassword: true,
    });
  } catch (error) {
    if (error.code === 11000)
      return res.status(409).json({ message: 'That email is already in use by another account.' });
    next(error);
  }
};

// ─── Profile ──────────────────────────────────────────────────────────────────

// @desc  Get logged-in user profile
// @route GET /api/auth/me
const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(serializeUser(user));
  } catch (error) {
    next(error);
  }
};

// @desc  Update own profile
// @route PUT /api/auth/profile
const updateProfile = async (req, res, next) => {
  try {
    const { name, phone, dateOfBirth, gender, occupation, address, medicalHistory, emergencyContact } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (name !== undefined) {
      if (typeof name !== 'string' || !name.trim())
        return res.status(400).json({ message: 'Name is required' });
      user.name = name.trim();
    }
    if (phone !== undefined) {
      if (typeof phone !== 'string')
        return res.status(400).json({ message: 'phone must be text' });
      const trimmedPhone = phone.trim();
      if (user.phoneVerified && normalizePhone(trimmedPhone) !== user.phone) {
        return res.status(400).json({
          message: 'A verified login phone cannot be changed from the profile',
        });
      }
      user.phone = user.phoneVerified ? user.phone : trimmedPhone;
    }
    for (const [field, value] of Object.entries({ occupation, address, medicalHistory })) {
      if (value === undefined) continue;
      if (typeof value !== 'string')
        return res.status(400).json({ message: `${field} must be text` });
      user[field] = value.trim();
    }
    if (dateOfBirth !== undefined) {
      if (dateOfBirth && !isValidBirthDate(dateOfBirth))
        return res.status(400).json({ message: 'Date of birth must be a valid past date' });
      user.dateOfBirth = dateOfBirth || undefined;
    }
    if (gender !== undefined) user.gender = gender || undefined;
    if (emergencyContact !== undefined) {
      if (!emergencyContact || typeof emergencyContact !== 'object' || Array.isArray(emergencyContact))
        return res.status(400).json({ message: 'Emergency contact must be an object' });
      user.emergencyContact = {
        name: String(emergencyContact.name || '').trim(),
        phone: String(emergencyContact.phone || '').trim(),
        relation: String(emergencyContact.relation || '').trim(),
      };
    }

    const updated = await user.save();
    res.json(serializeUser(updated));
  } catch (error) {
    next(error);
  }
};

// @desc  Change password (authenticated)
// @route PUT /api/auth/change-password
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    const pwdError = validatePasswordStrength(newPassword);
    if (pwdError) return res.status(400).json({ message: pwdError });

    const user = await User.findById(req.user._id).select('+tokenVersion');
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (!(await user.matchPassword(currentPassword)))
      return res.status(401).json({ message: 'Current password is incorrect' });

    user.password = newPassword;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();
    await AuthSession.updateMany(
      { user: user._id, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    await sendTokenResponse(res, user);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  googleAuth, sendOtp, register, login,
  sendPhoneOtp, registerWithPhone, loginWithPhone,
  refreshTokenHandler, logout,
  forgotPassword, resetPassword,
  sendSecondaryAdminEmailOtpHandler, setSecondaryAdminEmail,
  getMe, updateProfile, changePassword,
};
