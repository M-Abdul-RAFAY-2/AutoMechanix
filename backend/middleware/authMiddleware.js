const jwt = require('jsonwebtoken');

/**
 * Authentication & Role-Based Access Control (RBAC) Middleware
 * Applies Single Responsibility & DRY principles so JWT signing/verification,
 * user sanitization, and role authorization live in one reusable module.
 */

const JWT_SECRET = process.env.JWT_SECRET || 'automechanix_super_secret_jwt_key_2026';

/**
 * Generates a signed 7-day JWT for an authenticated user.
 * @param {Object} user - User record containing _id, email, and role
 * @returns {string} Signed JWT string
 */
const signToken = (user) => {
  return jwt.sign(
    {
      id: String(user._id),
      email: user.email,
      role: user.role,
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
};

/**
 * Verifies and decodes a JWT using the configured secret.
 * @param {string} token - Raw JWT string
 * @returns {Object} Decoded JWT payload
 */
const verifyToken = (token) => {
  return jwt.verify(token, JWT_SECRET);
};

/**
 * Strips sensitive fields (such as password hashes) from a User document or plain object.
 * @param {Object|null} userObj - Mongoose document or plain user object
 * @returns {Object|null} Sanitized plain object
 */
const sanitizeUser = (userObj) => {
  if (!userObj) return null;
  const plain = typeof userObj.toObject === 'function' ? userObj.toObject() : { ...userObj };
  delete plain.password;
  return plain;
};

/**
 * Express middleware that requires a valid `Authorization: Bearer <token>` header.
 * Populates `req.user` with `{ id, _id, email, role }`.
 */
const protect = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Please provide a valid Bearer token.',
    });
  }

  const token = authHeader.split(' ')[1]?.trim();
  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Please provide a valid Bearer token.',
    });
  }

  try {
    const decoded = verifyToken(token);
    req.user = {
      id: String(decoded.id),
      _id: String(decoded.id),
      email: decoded.email,
      role: decoded.role,
    };
    return next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication token.',
    });
  }
};

/**
 * Express RBAC middleware factory restricting route access to specific user roles.
 * Must be placed after `protect`.
 * @param {...string} allowedRoles - Permitted roles (e.g., 'customer', 'business_owner')
 */
const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Insufficient role permissions.',
      });
    }

    return next();
  };
};

module.exports = {
  JWT_SECRET,
  signToken,
  verifyToken,
  sanitizeUser,
  protect,
  authorizeRoles,
};
