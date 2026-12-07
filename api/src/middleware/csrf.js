const { isEnabled } = require('../config/securitySwitches');
const { logSecurityEvent } = require('../utils/logger');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  if (!isEnabled('SECURE_CSRF')) {
    // VULNERABLE (A01): No CSRF token or Origin verification on state-changing endpoints.
    return next();
  }

  // SECURE (A01): Verify Origin/Referer and double-submit / session-bound CSRF token.
  const allowedOrigin = process.env.CORS_ORIGIN || 'http://127.0.0.1:5173';
  const origin = req.headers.origin;
  const referer = req.headers.referer;

  if (origin && origin !== allowedOrigin) {
    logSecurityEvent('CSRF_BLOCKED', {
      severity: 'WARN',
      reason: 'Origin mismatch',
      origin,
      path: req.originalUrl,
    });
    return res.status(403).json({ error: 'CSRF check failed: invalid Origin' });
  }

  if (!origin && referer && !referer.startsWith(allowedOrigin)) {
    logSecurityEvent('CSRF_BLOCKED', {
      severity: 'WARN',
      reason: 'Referer mismatch',
      referer,
      path: req.originalUrl,
    });
    return res.status(403).json({ error: 'CSRF check failed: invalid Referer' });
  }

  const csrfHeader = req.headers['x-csrf-token'];
  if (!req.session || !csrfHeader || csrfHeader !== req.session.csrfToken) {
    logSecurityEvent('CSRF_BLOCKED', {
      severity: 'WARN',
      reason: 'Missing or invalid CSRF token',
      username: req.user?.username,
      path: req.originalUrl,
    });
    return res.status(403).json({ error: 'CSRF check failed: invalid CSRF token' });
  }

  return next();
}

module.exports = { csrfProtection };
