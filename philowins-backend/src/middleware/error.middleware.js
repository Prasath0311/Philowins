const logger = require('../utils/logger');
const { AppError } = require('../utils/errors');

function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found.`,
    },
  });
}

function errorHandler(err, req, res, _next) {
  const isAppError = err instanceof AppError;
  const statusCode = isAppError ? err.statusCode : err.status || 500;
  const code = isAppError ? err.code : 'INTERNAL_SERVER_ERROR';
  const message =
    isAppError || statusCode < 500
      ? err.message
      : 'An unexpected server error occurred.';

  // Note: __________03PhilowinsLogger.dbo.ELMAH_ErrorLogger defines TimeUtc & AllXml as varchar(1),
  // so SP_InsertErrorLog cannot accept real timestamps/XML without altering SQL schema (prohibited).
  // Errors are captured safely in structured server logs instead.
  logger.error(
    {
      statusCode,
      code,
      method: req.method,
      path: req.originalUrl,
      user: req.user ? { role: req.user.role, sub: req.user.sub } : undefined,
      err: statusCode >= 500 ? { message: err.message, stack: err.stack } : { message: err.message },
    },
    'API request error'
  );

  res.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
      ...(isAppError && err.details ? { details: err.details } : {}),
    },
  });
}

module.exports = { notFoundHandler, errorHandler };
