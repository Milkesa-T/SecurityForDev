/**
 * Central feature-switch registry for TableTap (Selam Kitchen).
 * Every switch defaults to false (INTENTIONALLY VULNERABLE).
 * Set SECURE_<FEATURE>=true in .env or toggle live from the /lab facilitator console.
 */
const SWITCH_NAMES = [
  'SECURE_IDOR',
  'SECURE_SESSION',
  'SECURE_XSS',
  'SECURE_NOSQL',
  'SECURE_SQL',
  'SECURE_AUTH',
  'SECURE_ROLES',
  'SECURE_CSRF',
  'SECURE_SSRF',
  'SECURE_VALIDATION',
  'SECURE_ERRORS',
  'SECURE_LOGGING',
];

const runtimeOverrides = new Map();

function isEnabled(name) {
  if (runtimeOverrides.has(name)) {
    return runtimeOverrides.get(name) === true;
  }
  return process.env[name] === 'true';
}

function setSwitchOverride(name, value) {
  if (SWITCH_NAMES.includes(name)) {
    runtimeOverrides.set(name, Boolean(value));
  }
}

function resetSwitchOverrides() {
  runtimeOverrides.clear();
}

function getSwitches() {
  const out = {};
  for (const name of SWITCH_NAMES) {
    out[name] = isEnabled(name);
  }
  return out;
}

module.exports = { isEnabled, getSwitches, setSwitchOverride, resetSwitchOverrides, SWITCH_NAMES };
