const crypto = require('crypto');
const { isEnabled } = require('../config/securitySwitches');
const { logSecurityEvent } = require('../utils/logger');

function errorHandler(err, req, res, _next) {
  const errorRef = crypto.randomUUID();

  if (!isEnabled('SECURE_ERRORS')) {
    // VULNERABLE (A02, A10): Leaks stack trace and internal error details to client.
    return res.status(err.status || 500).json({
      error: err.message || 'Internal Server Error',
      stack: err.stack,
      details: err,
    });
  }

  // SECURE (A02, A10): Log detailed error internally with reference ID; return generic message to client.
  logSecurityEvent('SERVER_ERROR', {
    severity: 'ERROR',
    errorRef,
    message: err.message,
    path: req.originalUrl,
    method: req.method,
  });
  console.error(`[ERROR ${errorRef}]`, err);

  return res.status(err.status || 500).json({
    error: 'An unexpected error occurred',
    ref: errorRef,
  });
}

module.exports = { errorHandler };
