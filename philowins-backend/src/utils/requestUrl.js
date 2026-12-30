const env = require('../config/env');

function resolveRequestBaseUrl(req) {
  if (!req || typeof req.get !== 'function') {
    return env.publicApiBaseUrl;
  }

  const forwardedHost = req.get('x-forwarded-host');
  const host = (forwardedHost ? forwardedHost.split(',')[0] : req.get('host') || '').trim();
  if (!host) {
    return env.publicApiBaseUrl;
  }

  const forwardedProto = req.get('x-forwarded-proto');
  const protocol = (forwardedProto ? forwardedProto.split(',')[0] : req.protocol || 'http').trim();
  return `${protocol}://${host}`;
}

function normalizeUrlValue(val, baseUrl) {
  if (typeof val !== 'string' || !val) return val;
  if (val.startsWith('/api/')) {
    return `${baseUrl}${val}`;
  }
  return val;
}

function resolveMediaUrlsDeep(value, baseUrl) {
  if (!baseUrl || value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => resolveMediaUrlsDeep(item, baseUrl));
  }
  if (typeof value !== 'object' || Buffer.isBuffer(value) || value instanceof Date) {
    return value;
  }

  const out = {};
  for (const [key, val] of Object.entries(value)) {
    if ((key === 'imageUrl' || key === 'profilePhotoUrl') && typeof val === 'string') {
      out[key] = normalizeUrlValue(val, baseUrl);
    } else if (key === 'images' && Array.isArray(val)) {
      out[key] = val.map((item) => normalizeUrlValue(item, baseUrl));
    } else {
      out[key] = resolveMediaUrlsDeep(val, baseUrl);
    }
  }
  return out;
}

module.exports = {
  resolveRequestBaseUrl,
  resolveMediaUrlsDeep,
};
