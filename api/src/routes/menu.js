const express = require('express');
const dns = require('dns').promises;
const net = require('net');
const MenuItem = require('../models/MenuItem');
const { isEnabled } = require('../config/securitySwitches');
const { requirePermission } = require('../middleware/auth');
const { csrfProtection } = require('../middleware/csrf');
const { logSecurityEvent } = require('../utils/logger');

const router = express.Router();

const ALLOWED_IMAGE_HOSTS = new Set(['images.tabletap.local', 'cdn.tabletap.local']);

function isPrivateOrLinkLocalIp(ip) {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts[0] === 127) return true; // Loopback 127.0.0.0/8
    if (parts[0] === 10) return true; // Private 10.0.0.0/8
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true; // Private 172.16.0.0/12
    if (parts[0] === 192 && parts[1] === 168) return true; // Private 192.168.0.0/16
    if (parts[0] === 169 && parts[1] === 254) return true; // Link-local / cloud metadata 169.254.0.0/16
    if (parts[0] === 0) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    return (
      lower === '::1' ||
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      lower.startsWith('fe80') ||
      lower.startsWith('::ffff:127.') ||
      lower.startsWith('::ffff:10.') ||
      lower.startsWith('::ffff:192.168.') ||
      lower.startsWith('::ffff:169.254.')
    );
  }
  return true;
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Menu listing + search (Scenario 4: NoSQL injection via name[$ne])
router.get('/menu', async (req, res, next) => {
  try {
    const { name } = req.query;
    let query = {};

    if (name !== undefined) {
      if (!isEnabled('SECURE_NOSQL')) {
        // VULNERABLE (A05): Passes req.query.name directly to Mongoose (e.g. ?name[$ne]=x).
        query = typeof name === 'object' ? { name } : { name: new RegExp(String(name), 'i') };
      } else {
        // SECURE (A05): Reject non-string query objects and escape regex metacharacters.
        if (typeof name !== 'string') {
          return res.status(400).json({ error: 'Invalid search parameter type' });
        }
        query = { name: new RegExp(escapeRegex(name.slice(0, 60)), 'i') };
      }
    }

    const items = await MenuItem.find(query).sort({ category: 1, name: 1 });
    return res.json(items);
  } catch (err) {
    return next(err);
  }
});

router.post('/menu', requirePermission('menu:create'), csrfProtection, async (req, res, next) => {
  try {
    const { name, description, price, category, imageUrl } = req.body;
    const item = await MenuItem.create({ name, description, price: Number(price), category, imageUrl });
    return res.status(201).json(item);
  } catch (err) {
    return next(err);
  }
});

router.put('/menu/:id', requirePermission('menu:update'), csrfProtection, async (req, res, next) => {
  try {
    const item = await MenuItem.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!item) return res.status(404).json({ error: 'Menu item not found' });
    return res.json(item);
  } catch (err) {
    return next(err);
  }
});

router.delete('/menu/:id', requirePermission('menu:delete'), csrfProtection, async (req, res, next) => {
  try {
    const item = await MenuItem.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ error: 'Menu item not found' });
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

// Scenario 9 (A01/SSRF): Admin "import menu image by URL"
router.post('/menu/import-image', requirePermission('menu:import_image'), csrfProtection, async (req, res, next) => {
  try {
    const { url, menuItemId } = req.body;
    if (!url || typeof url !== 'string') {
      return res.status(400).json({ error: 'URL is required' });
    }

    if (!isEnabled('SECURE_SSRF')) {
      // VULNERABLE (A01/SSRF): Fetches any URL without scheme, host, private-IP, or redirect checks.
      const response = await fetch(url);
      const bodyText = await response.text();
      if (menuItemId) {
        await MenuItem.findByIdAndUpdate(menuItemId, { imageUrl: url });
      }
      return res.json({
        imported: true,
        fetchedUrl: url,
        status: response.status,
        contentType: response.headers.get('content-type'),
        preview: bodyText.slice(0, 1000),
      });
    }

    // SECURE (A01/SSRF): Enforce HTTPS, host allow-list, block private/link-local IPs, and disable redirects.
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      return res.status(400).json({ error: 'Malformed URL' });
    }

    if (parsed.protocol !== 'https:') {
      logSecurityEvent('SSRF_BLOCKED', { severity: 'WARN', reason: 'Non-HTTPS scheme', url });
      return res.status(400).json({ error: 'Only HTTPS URLs are permitted' });
    }

    if (!ALLOWED_IMAGE_HOSTS.has(parsed.hostname.toLowerCase())) {
      logSecurityEvent('SSRF_BLOCKED', { severity: 'WARN', reason: 'Host not in allow-list', hostname: parsed.hostname });
      return res.status(403).json({ error: 'Image host is not in the allow-list' });
    }

    if (net.isIP(parsed.hostname)) {
      if (isPrivateOrLinkLocalIp(parsed.hostname)) {
        logSecurityEvent('SSRF_BLOCKED', { severity: 'WARN', reason: 'Private IP literal', hostname: parsed.hostname });
        return res.status(403).json({ error: 'Private and link-local IP addresses are blocked' });
      }
    } else {
      const addresses = await dns.lookup(parsed.hostname, { all: true });
      for (const addr of addresses) {
        if (isPrivateOrLinkLocalIp(addr.address)) {
          logSecurityEvent('SSRF_BLOCKED', { severity: 'WARN', reason: 'Resolved to private IP', address: addr.address });
          return res.status(403).json({ error: 'Resolved IP address is blocked' });
        }
      }
    }

    const response = await fetch(parsed.toString(), { redirect: 'error' });
    const bodyText = await response.text();
    if (menuItemId) {
      await MenuItem.findByIdAndUpdate(menuItemId, { imageUrl: parsed.toString() });
    }
    return res.json({
      imported: true,
      fetchedUrl: parsed.toString(),
      status: response.status,
      contentType: response.headers.get('content-type'),
      preview: bodyText.slice(0, 500),
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
