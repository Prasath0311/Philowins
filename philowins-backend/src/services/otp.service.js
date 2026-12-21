const crypto = require('crypto');
const env = require('../config/env');
const logger = require('../utils/logger');

// Ephemeral in-memory metadata only (tracking delivery channel & TTL hints).
// Actual OTP persistence remains in existing SQL AccountforCustomer / AccountforSeller tables.
const otpChallengeMeta = new Map();

function generateOtpCode() {
  return String(crypto.randomInt(100000, 1000000));
}

async function deliverOtp({ target, channel = 'mobile', purpose, code, recipientEmail }) {
  const key = `${purpose}:${target}`;
  otpChallengeMeta.set(key, {
    expiresAt: Date.now() + env.otp.ttlMinutes * 60 * 1000,
    channel,
  });

  if (env.otp.deliveryMode === 'webhook' && env.otp.webhookUrl) {
    const response = await fetch(env.otp.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        target,
        recipientEmail,
        purpose,
        code,
        ttlMinutes: env.otp.ttlMinutes,
      }),
    });
    if (!response.ok) {
      logger.warn({ status: response.status, purpose }, 'OTP webhook delivery failed');
    }
    return { deliveredVia: 'webhook' };
  }

  logger.info(
    {
      purpose,
      target: target ? `***${String(target).slice(-4)}` : 'unknown',
      mode: env.otp.deliveryMode,
      ...(env.nodeEnv === 'development' ? { devOtp: code } : {}),
    },
    'OTP issued (website SMS/email gateway not configured; MI-03)'
  );

  return {
    deliveredVia: env.otp.deliveryMode,
    ...(env.nodeEnv === 'development' ? { devPreviewOtp: code } : {}),
  };
}

function isOtpNotExpired(target, purpose) {
  const meta = otpChallengeMeta.get(`${purpose}:${target}`);
  if (!meta) return true; // Allows verifying pre-existing DB OTP rows without server state
  return Date.now() <= meta.expiresAt;
}

module.exports = {
  generateOtpCode,
  deliverOtp,
  isOtpNotExpired,
};
