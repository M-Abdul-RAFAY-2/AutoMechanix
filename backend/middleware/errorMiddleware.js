/**
 * Centralized Express Error-Handling Middleware
 * Eliminates duplicated try/catch JSON formatting across MVC controllers
 * and normalizes Mongoose/JWT errors into clean HTTP responses.
 */

class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Fallback middleware for unmatched API routes.
 */
const notFoundHandler = (req, res, next) => {
  next(new AppError(`Route not found: ${req.originalUrl}`, 404));
};

/**
 * Global Express error-handling middleware (4-argument signature).
 */
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error.';

  if (err.name === 'ValidationError') {
    statusCode = 400;
    const details = Object.values(err.errors || {})
      .map((item) => item.message)
      .filter(Boolean);
    if (details.length > 0) {
      message = details.join(' ');
    }
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid identifier format for ${err.path || 'resource'}.`;
  } else if (err.code === 11000) {
    statusCode = 409;
    const duplicateField = Object.keys(err.keyPattern || {})[0] || 'field';
    message = `Duplicate value for ${duplicateField}.`;
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Invalid or expired authentication token.';
  }

  return res.status(statusCode).json({
    success: false,
    message,
    ...(process.env.NODE_ENV !== 'production' ? { error: err.message } : {}),
  });
};

module.exports = {
  AppError,
  notFoundHandler,
  errorHandler,
};
