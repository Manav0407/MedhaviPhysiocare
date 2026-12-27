const crypto = require('crypto');
const { getCookieOptions } = require('../utils/cookieConfig');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const CSRF_COOKIE = 'csrfToken';
const CSRF_HEADER = 'x-csrf-token';

const issueCsrfToken = (req, res) => {
  const token = crypto.randomBytes(32).toString('hex');
  res.cookie(CSRF_COOKIE, token, getCookieOptions(false));
  res.json({ csrfToken: token });
};

const validateOrigin = (req, res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();

  const allowedOrigin = process.env.CLIENT_URL || 'http://localhost:5173';
  const requestOrigin = req.get('origin');
  if (!allowedOrigin || (requestOrigin && requestOrigin !== allowedOrigin)) {
    return res.status(403).json({ message: 'Invalid request origin' });
  }

  next();
};

const csrfProtection = (req, res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();

  const cookieToken = req.cookies?.[CSRF_COOKIE];
  const headerToken = req.get(CSRF_HEADER);
  if (!cookieToken || !headerToken || cookieToken.length !== headerToken.length) {
    return res.status(403).json({ message: 'Invalid CSRF token' });
  }

  const matches = crypto.timingSafeEqual(
    Buffer.from(cookieToken),
    Buffer.from(headerToken)
  );
  if (!matches) return res.status(403).json({ message: 'Invalid CSRF token' });

  next();
};

module.exports = { issueCsrfToken, validateOrigin, csrfProtection };
