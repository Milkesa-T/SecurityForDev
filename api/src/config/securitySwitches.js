/**
 * Central feature-switch registry for TableTap.
 * Every switch defaults to false (INTENTIONALLY VULNERABLE).
 * Set SECURE_<FEATURE>=true in .env or environment to enable the hardened path.
 */
function isEnabled(name) {
  return process.env[name] === 'true';
}

function getSwitches() {
  return {
    SECURE_IDOR: isEnabled('SECURE_IDOR'),
    SECURE_SESSION: isEnabled('SECURE_SESSION'),
    SECURE_XSS: isEnabled('SECURE_XSS'),
    SECURE_NOSQL: isEnabled('SECURE_NOSQL'),
    SECURE_SQL: isEnabled('SECURE_SQL'),
    SECURE_AUTH: isEnabled('SECURE_AUTH'),
    SECURE_ROLES: isEnabled('SECURE_ROLES'),
    SECURE_CSRF: isEnabled('SECURE_CSRF'),
    SECURE_SSRF: isEnabled('SECURE_SSRF'),
    SECURE_VALIDATION: isEnabled('SECURE_VALIDATION'),
    SECURE_ERRORS: isEnabled('SECURE_ERRORS'),
    SECURE_LOGGING: isEnabled('SECURE_LOGGING'),
  };
}

module.exports = { isEnabled, getSwitches };
