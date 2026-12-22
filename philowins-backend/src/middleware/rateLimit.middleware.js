const rateLimit = require('express-rate-limit');

const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1200,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === 'GET' && /^\/v1\/products\/[^/]+\/images\/\d+$/.test(req.path),
  message: { success: false, error: { code: 'RATE_LIMITED', message: 'Too many requests.' } },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { code: 'AUTH_RATE_LIMITED', message: 'Too many authentication attempts. Try again later.' },
  },
});

const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { code: 'OTP_RATE_LIMITED', message: 'Too many OTP requests. Please wait before retrying.' },
  },
});

module.exports = { globalLimiter, authLimiter, otpLimiter };
