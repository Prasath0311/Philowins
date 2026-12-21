const crypto = require('crypto');
const env = require('../config/env');
const { AppError } = require('../utils/errors');

// Website payment gateway code was not provided (MI-02).
// COD ('cash') is supported natively; online modes ('UPI', 'UPI_CREDIT_CARD') are isolated
// behind this configurable adapter so real merchant webhooks can verify signatures later.
function createPaymentSession({ orderId, totalAmount, paymentMode }) {
  if (paymentMode === 'cash') {
    return {
      provider: 'cod',
      requiresExternalRedirect: false,
      orderId,
      amount: totalAmount,
    };
  }

  return {
    provider: env.payment.provider,
    requiresExternalRedirect: env.payment.provider !== 'stub',
    orderId,
    amount: totalAmount,
    note:
      env.payment.provider === 'stub'
        ? 'Development stub payment session (website payment gateway source code not provided; MI-02).'
        : 'Redirect user to configured merchant gateway session.',
  };
}

function verifyPaymentConfirmation({ orderId, paymentMode, signature }) {
  if (paymentMode === 'cash') {
    return { verified: true, resolvedStatus: 'PAID' };
  }

  if (env.payment.provider === 'stub') {
    if (env.nodeEnv === 'production') {
      throw new AppError(
        'Online payment verification is disabled in production until PAYMENT_PROVIDER and webhook secrets are configured (MI-02).',
        501,
        'PAYMENT_GATEWAY_NOT_CONFIGURED'
      );
    }
    return { verified: true, resolvedStatus: 'PAID' };
  }

  if (!env.payment.webhookSecret || !signature) {
    throw new AppError('Missing payment gateway signature.', 400, 'INVALID_PAYMENT_SIGNATURE');
  }

  const expected = crypto
    .createHmac('sha256', env.payment.webhookSecret)
    .update(orderId)
    .digest('hex');

  if (signature !== expected) {
    throw new AppError('Payment signature verification failed.', 403, 'INVALID_PAYMENT_SIGNATURE');
  }

  return { verified: true, resolvedStatus: 'PAID' };
}

module.exports = {
  createPaymentSession,
  verifyPaymentConfirmation,
};
