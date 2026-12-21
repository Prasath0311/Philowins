const { AppError } = require('../utils/errors');
const { verifyAuthToken } = require('../utils/jwt');

function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

function authenticate(req, res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return next(new AppError('Authentication token required.', 401, 'UNAUTHORIZED'));
    }
    const payload = verifyAuthToken(token);
    req.user = payload;
    return next();
  } catch (err) {
    return next(new AppError('Invalid or expired authentication token.', 401, 'INVALID_TOKEN'));
  }
}

function optionalAuthenticate(req, res, next) {
  try {
    const token = extractBearerToken(req);
    if (token) {
      req.user = verifyAuthToken(token);
    }
  } catch (_) {
    // Public routes ignore expired optional tokens cleanly
  }
  return next();
}

function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
          403,
          'FORBIDDEN'
        )
      );
    }
    return next();
  };
}

module.exports = {
  authenticate,
  optionalAuthenticate,
  authorizeRoles,
};
