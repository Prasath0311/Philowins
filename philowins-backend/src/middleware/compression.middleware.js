const zlib = require('node:zlib');

const COMPRESSIBLE_RE = /json|text\/|javascript|csv|xml|svg/i;
const MIN_COMPRESS_BYTES = 1024;

function pickEncoding(headerVal) {
  const raw = String(headerVal || '').toLowerCase();
  if (!raw) return null;
  if (/\bgzip\b/.test(raw)) return 'gzip';
  if (/\bdeflate\b/.test(raw)) return 'deflate';
  return null;
}

/**
 * Lightweight built-in gzip/deflate middleware for JSON and text payloads (>= 1 KB).
 */
function compressionMiddleware(req, res, next) {
  if (req.method === 'HEAD') return next();
  const encoding = pickEncoding(req.headers['accept-encoding']);
  if (!encoding) return next();

  const originalSend = res.send.bind(res);
  let handled = false;

  res.send = (body) => {
    if (handled || res.headersSent || body == null) {
      return originalSend(body);
    }
    if (res.statusCode === 204 || res.statusCode === 304 || res.getHeader('Content-Encoding')) {
      return originalSend(body);
    }

    let buf;
    if (Buffer.isBuffer(body)) {
      buf = body;
    } else if (typeof body === 'string') {
      buf = Buffer.from(body, 'utf8');
    } else {
      return originalSend(body);
    }

    if (buf.length < MIN_COMPRESS_BYTES) {
      return originalSend(body);
    }

    const contentType = String(res.getHeader('Content-Type') || '');
    if (contentType && !COMPRESSIBLE_RE.test(contentType)) {
      return originalSend(body);
    }

    handled = true;
    const compressFn = encoding === 'gzip' ? zlib.gzip : zlib.deflate;
    compressFn(buf, { level: 6 }, (err, compressed) => {
      if (err || !compressed || compressed.length >= buf.length) {
        return originalSend(buf);
      }
      if (typeof res.vary === 'function') {
        res.vary('Accept-Encoding');
      } else {
        res.setHeader('Vary', 'Accept-Encoding');
      }
      res.setHeader('Content-Encoding', encoding);
      res.setHeader('Content-Length', String(compressed.length));
      return originalSend(compressed);
    });

    return res;
  };

  return next();
}

module.exports = { compressionMiddleware };
