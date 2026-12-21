const pino = require('pino');

const logger = pino({
  level: process.env.LOG_LEVEL || (process.env.NODE_ENV === 'production' ? 'info' : 'debug'),
  redact: {
    paths: [
      'req.headers.authorization',
      'body.password',
      'body.confirmPassword',
      'body.newPassword',
      'body.otp',
      'password',
      'DB_PASSWORD',
    ],
    censor: '[REDACTED]',
  },
});

module.exports = logger;
