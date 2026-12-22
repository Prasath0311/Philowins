const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');

function signAuthToken(user) {
  return jwt.sign(
    {
      sub: user.role === 'seller' || user.role === 'admin' ? user.email : user.mobile,
      role: user.role,
      mobile: user.mobile,
      email: user.email,
      userName: user.userName || undefined,
    },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn }
  );
}

function verifyAuthToken(token) {
  return jwt.verify(token, env.jwt.secret);
}

function timingSafeTextEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB) && a === b;
}

module.exports = { signAuthToken, verifyAuthToken, timingSafeTextEqual };
