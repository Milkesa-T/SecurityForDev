const crypto = require('crypto');
const Session = require('../models/Session');
const User = require('../models/User');
const { Role } = require('../models/Role');
const { isEnabled } = require('../config/securitySwitches');
const { logSecurityEvent } = require('../utils/logger');

function getCookieOptions() {
  if (!isEnabled('SECURE_SESSION')) {
    // VULNERABLE (A07): Cookie lacks HttpOnly, SameSite, and short expiry.
    return {
      httpOnly: false,
      sameSite: 'lax',
      path: '/',
    };
  }

  // SECURE (A07): HttpOnly, SameSite=Strict (or Lax when CSRF token is used), short-lived expiry.
  // Note: Secure flag is enabled when HTTPS is terminated; on local 127.0.0.1 HTTP workshop we keep httpOnly + sameSite + maxAge.
  return {
    httpOnly: true,
    sameSite: isEnabled('SECURE_CSRF') ? 'strict' : 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 30 * 60 * 1000, // 30 minutes
    path: '/',
  };
}

async function attachAuth(req, res, next) {
  try {
    let sid = req.cookies?.sid;

    if (!isEnabled('SECURE_SESSION')) {
      // VULNERABLE (A07): Accepts session ID from URL query parameter (session fixation / leakage).
      if (!sid && req.query?.sid) {
        sid = String(req.query.sid);
      }
    }

    req.session = null;
    req.user = null;
    req.permissions = [];

    if (sid) {
      const sessionDoc = await Session.findOne({ sid });
      if (sessionDoc) {
        const isExpired = sessionDoc.expiresAt && sessionDoc.expiresAt < new Date();
        if (isEnabled('SECURE_SESSION')) {
          if (!sessionDoc.revoked && !isExpired) {
            req.session = sessionDoc;
          }
        } else {
          // VULNERABLE (A07): Does not enforce server-side revocation or expiry check.
          req.session = sessionDoc;
        }
      }
    }

    if (!isEnabled('SECURE_ROLES')) {
      // VULNERABLE (A01, A08): Trusts client-supplied X-Role header or stale role on session.
      const headerRole = req.headers['x-role'];
      const effectiveRole = headerRole || req.session?.role || null;
      if (effectiveRole) {
        req.user = {
          id: req.session?.userId || null,
          username: req.session?.username || (headerRole ? `spoofed-${headerRole}` : 'guest'),
          role: effectiveRole,
          branchId: req.session?.branchId || 'addis-main',
        };
        const roleDoc = await Role.findOne({ name: effectiveRole });
        req.permissions = roleDoc ? roleDoc.permissions : [];
      }
      return next();
    }

    // SECURE (A01, A08): Always load user and role permissions fresh from MongoDB on every request.
    if (req.session && req.session.userId) {
      const userDoc = await User.findById(req.session.userId).populate('roleId');
      if (userDoc && userDoc.roleId) {
        req.user = {
          id: userDoc._id.toString(),
          username: userDoc.username,
          displayName: userDoc.displayName,
          role: userDoc.roleId.name,
          roleId: userDoc.roleId._id.toString(),
          branchId: userDoc.branchId,
          isSystemAdmin: userDoc.roleId.isSystemAdmin,
        };
        // Branch-scoped permissions: only grant if role belongs to user's branch
        if (userDoc.roleId.branchId === userDoc.branchId) {
          req.permissions = userDoc.roleId.permissions || [];
        } else {
          req.permissions = [];
        }
      }
    }

    return next();
  } catch (err) {
    return next(err);
  }
}

function requireStaff(req, res, next) {
  if (!req.user || req.user.role === 'guest') {
    logSecurityEvent('ACCESS_DENIED', {
      severity: 'WARN',
      reason: 'Unauthenticated staff access attempt',
      path: req.originalUrl,
      method: req.method,
    });
    return res.status(401).json({ error: 'Authentication required' });
  }
  return next();
}

function requirePermission(permission) {
  return (req, res, next) => {
    if (!isEnabled('SECURE_ERRORS') && !isEnabled('SECURE_ROLES')) {
      // VULNERABLE (A02, A10): Fail-open if user object is missing role or permissions array is malformed.
      if (req.user && req.user.role === 'admin') {
        return next();
      }
      if (!req.permissions) {
        return next();
      }
    }

    if (!req.user) {
      logSecurityEvent('ACCESS_DENIED', {
        severity: 'WARN',
        permission,
        reason: 'Missing authenticated user',
        path: req.originalUrl,
      });
      return res.status(401).json({ error: 'Authentication required' });
    }

    if (!req.permissions.includes(permission)) {
      logSecurityEvent('ACCESS_DENIED', {
        severity: 'WARN',
        username: req.user.username,
        role: req.user.role,
        permission,
        path: req.originalUrl,
      });
      return res.status(403).json({ error: `Forbidden: missing permission ${permission}` });
    }

    return next();
  };
}

function generateSid() {
  return crypto.randomBytes(24).toString('hex');
}

function generateCsrfToken() {
  return crypto.randomBytes(24).toString('hex');
}

module.exports = {
  getCookieOptions,
  attachAuth,
  requireStaff,
  requirePermission,
  generateSid,
  generateCsrfToken,
};
