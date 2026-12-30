function isCodPaymentMode(paymentMode) {
  const mode = String(paymentMode || '').trim().toLowerCase();
  return (
    mode === 'cash' ||
    mode === 'cod' ||
    mode === 'cash on delivery' ||
    mode === 'cashondelivery' ||
    mode === 'cash_on_delivery'
  );
}

function formatPaymentDisplayStatus(paymentStatus, paymentMode) {
  const raw = String(paymentStatus || '').trim();
  const upper = raw.toUpperCase();
  if (isCodPaymentMode(paymentMode)) {
    if (
      !raw ||
      upper === 'PAID' ||
      upper === 'CONFIRMED' ||
      upper === 'SUCCESS' ||
      upper === 'COMPLETED'
    ) {
      return 'COD';
    }
    if (upper === 'PENDING') {
      return 'COD Pending';
    }
  }
  return raw || 'Pending';
}

function formatPaymentModeDisplay(paymentMode) {
  const raw = String(paymentMode || '').trim();
  if (!raw) return '—';
  if (isCodPaymentMode(raw)) return 'COD';
  return raw;
}

module.exports = {
  isCodPaymentMode,
  formatPaymentDisplayStatus,
  formatPaymentModeDisplay,
};
