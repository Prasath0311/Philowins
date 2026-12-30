function detectImageMime(buffer) {
  if (!buffer || buffer.length < 4) return 'application/octet-stream';
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'image/png';
  }
  if (
    buffer.length >= 12 &&
    buffer.slice(0, 4).toString('ascii') === 'RIFF' &&
    buffer.slice(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return 'application/octet-stream';
}

function stripDataUriToBuffer(value) {
  if (!value) return null;
  if (Buffer.isBuffer(value)) return value;
  if (typeof value !== 'string') return null;
  const idx = value.indexOf('base64,');
  const b64 = idx !== -1 ? value.slice(idx + 7) : value;
  if (!b64.trim()) return null;
  return Buffer.from(b64, 'base64');
}

function buildProductImagePath(categoryId, slot = 1) {
  return `/api/v1/products/${encodeURIComponent(categoryId)}/images/${slot}`;
}

function buildProductImageUrls(baseUrl, categoryId, slots = [1]) {
  return slots.map((slot) => `${baseUrl}${buildProductImagePath(categoryId, slot)}`);
}

function buildSellerProfilePhotoPath(sellerId, updatedOn) {
  const numericId = Number(sellerId);
  if (!Number.isFinite(numericId) || numericId <= 0) return null;
  const base = `/api/v1/seller/profile-photo/${numericId}`;
  if (!updatedOn) return base;
  const ts = updatedOn instanceof Date ? updatedOn.getTime() : Date.parse(String(updatedOn));
  return Number.isFinite(ts) && ts > 0 ? `${base}?v=${ts}` : base;
}

module.exports = {
  detectImageMime,
  stripDataUriToBuffer,
  buildProductImagePath,
  buildProductImageUrls,
  buildSellerProfilePhotoPath,
};
