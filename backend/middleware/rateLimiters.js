const { rateLimit } = require('express-rate-limit');

const createLimiter = ({ windowMs, limit, message, skip }) => rateLimit({
  windowMs,
  limit,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip,
  handler: (req, res) => {
    req.log?.warn({ limit, windowMs }, 'Rate limit exceeded');
    res.status(429).json({ message, requestId: req.id });
  },
});

const apiLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.API_RATE_LIMIT || 500),
  message: 'Too many requests. Please try again later.',
});

const authLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.AUTH_RATE_LIMIT || 50),
  message: 'Too many authentication attempts. Please try again later.',
});

const sensitiveAuthLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.SENSITIVE_AUTH_RATE_LIMIT || 10),
  message: 'Too many sign-in or verification attempts. Please try again later.',
});

const mutationLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.MUTATION_RATE_LIMIT || 150),
  message: 'Too many changes submitted. Please try again later.',
  skip: req => ['GET', 'HEAD', 'OPTIONS'].includes(req.method),
});

module.exports = { apiLimiter, authLimiter, sensitiveAuthLimiter, mutationLimiter };