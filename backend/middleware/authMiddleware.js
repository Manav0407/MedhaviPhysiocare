const jwt = require('jsonwebtoken');
const User = require('../models/User');

const protect = async (req, res, next) => {
  let token;

  // 1. Try Authorization header first (for API clients / mobile)
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }
  // 2. Fallback to HttpOnly accessToken cookie (for browser sessions)
  else if (req.cookies?.accessToken) {
    token = req.cookies.accessToken;
  }

  if (!token) {
    return res.status(401).json({ message: 'Not authorized, no token' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = await User.findById(decoded.id).select('-password +tokenVersion');
    if (!req.user) return res.status(401).json({ message: 'User not found' });
    if (!req.user.isActive)
      return res.status(403).json({ message: 'Account deactivated. Contact admin.' });
    if ((decoded.tokenVersion || 0) !== (req.user.tokenVersion || 0))
      return res.status(401).json({ message: 'Session expired. Please login again.' });
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Not authorized, invalid token' });
  }
};

const adminOnly = (req, res, next) => {
  if (req.user && req.user.role === 'admin') return next();
  return res.status(403).json({ message: 'Access denied: admins only' });
};

const patientOnly = (req, res, next) => {
  if (req.user && req.user.role === 'patient') return next();
  return res.status(403).json({ message: 'Access denied: patients only' });
};

module.exports = { protect, adminOnly, patientOnly };
