const mongoose = require('mongoose');

const notFound = (req, res, next) => {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
};

const errorHandler = (error, req, res, next) => {
  if (res.headersSent) return next(error);

  let statusCode = error.statusCode || error.status || 500;
  let message = error.message || 'Internal server error';

  if (error instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = `Invalid ${error.path}`;
  } else if (error instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    message = Object.values(error.errors).map(item => item.message).join(', ');
  } else if (error.code === 11000) {
    statusCode = 409;
    message = 'A record with those details already exists';
  }

  const logLevel = statusCode >= 500 ? 'error' : 'warn';
  req.log?.[logLevel]({ err: error, statusCode }, 'Request failed');

  res.status(statusCode).json({
    message: statusCode >= 500 && process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : message,
    requestId: req.id,
  });
};

module.exports = { notFound, errorHandler };