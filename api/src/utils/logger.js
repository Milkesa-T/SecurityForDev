const fs = require('fs');
const path = require('path');
const { isEnabled } = require('../config/securitySwitches');

const LOG_FILE = process.env.LOG_FILE_PATH || path.join(__dirname, '../../logs/security.jsonl');

function ensureLogDir() {
  const dir = path.dirname(LOG_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordHash',
  'token',
  'sid',
  'cookie',
  'secret',
  'totpSecret',
  'authorization',
  'guestToken',
]);

function redactObject(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(redactObject);
  const out = {};
  for (const [key, val] of Object.entries(obj)) {
    if (SENSITIVE_KEYS.has(key)) {
      out[key] = '[REDACTED]';
    } else if (typeof val === 'object' && val !== null) {
      out[key] = redactObject(val);
    } else {
      out[key] = val;
    }
  }
  return out;
}

/**
 * Security event logger (Scenario 12 - A09).
 */
function logSecurityEvent(eventType, details = {}) {
  ensureLogDir();

  if (!isEnabled('SECURE_LOGGING')) {
    // VULNERABLE (A09): Logs nothing useful for security auditing, or logs raw secrets/passwords.
    if (eventType === 'AUTH_ATTEMPT_RAW') {
      const rawEntry = {
        timestamp: new Date().toISOString(),
        level: 'DEBUG',
        event: eventType,
        rawDetails: details,
      };
      fs.appendFileSync(LOG_FILE, JSON.stringify(rawEntry) + '\n');
    }
    return;
  }

  // SECURE (A09): Structured JSON security event with sensitive fields redacted.
  const entry = {
    timestamp: new Date().toISOString(),
    level: details.severity || 'INFO',
    event: eventType,
    ...redactObject(details),
  };
  const line = JSON.stringify(entry);
  fs.appendFileSync(LOG_FILE, line + '\n');
  console.log('[SECURITY]', line);
}

function readRecentLogs(limit = 100) {
  ensureLogDir();
  if (!fs.existsSync(LOG_FILE)) return [];
  const raw = fs.readFileSync(LOG_FILE, 'utf8').trim();
  if (!raw) return [];
  const lines = raw.split('\n');
  return lines
    .slice(-limit)
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return { raw: line };
      }
    })
    .reverse();
}

module.exports = { logSecurityEvent, readRecentLogs, redactObject };
