class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details = undefined) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

class NotImplementedFeatureError extends AppError {
  constructor(feature, reason) {
    super(
      `${feature} is not supported by existing database stored procedures: ${reason}`,
      501,
      'FEATURE_REQUIRES_DB_SP_APPROVAL',
      { feature, reason }
    );
  }
}

module.exports = { AppError, NotImplementedFeatureError };
