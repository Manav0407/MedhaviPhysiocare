const pino = require('pino');

const logger = pino({
  level: process.env.LOG_LEVEL || (process.env.NODE_ENV === 'production' ? 'info' : 'debug'),
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.headers.x-csrf-token',
      'password',
      'token',
      'refreshToken',
      'otp',
    ],
    censor: '[REDACTED]',
  },
});

module.exports = logger;