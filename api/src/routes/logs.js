const express = require('express');
const { readRecentLogs } = require('../utils/logger');
const { isEnabled } = require('../config/securitySwitches');
const { requirePermission } = require('../middleware/auth');

const router = express.Router();

router.get('/logs', (req, res, next) => {
  if (isEnabled('SECURE_ROLES')) {
    return requirePermission('logs:read')(req, res, () => {
      const logs = readRecentLogs(100);
      return res.json({ logs });
    });
  }
  const logs = readRecentLogs(100);
  return res.json({ logs });
});

module.exports = router;
