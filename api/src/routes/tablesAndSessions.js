const express = require('express');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const Table = require('../models/Table');
const DiningSession = require('../models/DiningSession');
const Order = require('../models/Order');
const { isEnabled } = require('../config/securitySwitches');
const { requirePermission } = require('../middleware/auth');
const { csrfProtection } = require('../middleware/csrf');
const { logSecurityEvent } = require('../utils/logger');

const router = express.Router();

// List all 5 restaurant tables
router.get('/tables', async (req, res, next) => {
  try {
    const tables = await Table.find().sort({ tableNumber: 1 });
    return res.json(tables);
  } catch (err) {
    return next(err);
  }
});

// Guest scans QR code at a table -> starts a temporary DiningSession (PENDING_APPROVAL)
router.post('/sessions/scan', async (req, res, next) => {
  try {
    const { tableId, guestName } = req.body;
    const isNum = /^\d+$/.test(String(tableId));

    if (isEnabled('SECURE_IDOR') && isNum) {
      // SECURE (A01): Reject sequential table numbers; require unguessable table UUID from QR code.
      return res.status(400).json({ error: 'Sequential table IDs are disabled. Scan the table QR UUID.' });
    }

    const table = isNum
      ? await Table.findOne({ tableNumber: Number(tableId) })
      : await Table.findOne({ uuid: String(tableId) });

    if (!table) {
      return res.status(404).json({ error: 'Table not found' });
    }

    const now = new Date();
    const sessionId = uuidv4();
    const guestToken = crypto.randomBytes(24).toString('hex');

    // In vulnerable mode, auto-open for convenience; in secure mode, require staff approval (PENDING_APPROVAL -> OPEN)
    const initialStatus = isEnabled('SECURE_IDOR') ? 'PENDING_APPROVAL' : 'OPEN';

    const diningSession = await DiningSession.create({
      sessionId,
      tableNumber: table.tableNumber,
      tableUuid: table.uuid,
      status: initialStatus,
      guestToken,
      guestName: String(guestName || 'Guest').slice(0, 50),
      approvedAt: initialStatus === 'OPEN' ? now : null,
      lastActivityAt: now,
      expiresAt: new Date(now.getTime() + 2 * 60 * 60 * 1000),
    });

    logSecurityEvent('SESSION_CREATED', {
      sessionId: diningSession.sessionId,
      tableNumber: table.tableNumber,
      status: diningSession.status,
    });

    return res.status(201).json({
      sessionId: diningSession.sessionId,
      tableNumber: table.tableNumber,
      tableUuid: table.uuid,
      status: diningSession.status,
      guestToken: diningSession.guestToken,
      expiresAt: diningSession.expiresAt,
    });
  } catch (err) {
    return next(err);
  }
});

// Staff lists all dining sessions
router.get('/sessions', requirePermission('orders:read'), async (req, res, next) => {
  try {
    const sessions = await DiningSession.find().sort({ createdAt: -1 }).limit(50);
    return res.json(sessions);
  } catch (err) {
    return next(err);
  }
});

// Staff approves a PENDING_APPROVAL dining session -> OPEN
router.post('/sessions/:sessionId/approve', requirePermission('sessions:approve'), csrfProtection, async (req, res, next) => {
  try {
    const session = await DiningSession.findOne({ sessionId: req.params.sessionId });
    if (!session) return res.status(404).json({ error: 'Dining session not found' });
    if (session.status !== 'PENDING_APPROVAL') {
      return res.status(400).json({ error: `Cannot approve session in state ${session.status}` });
    }

    const now = new Date();
    session.status = 'OPEN';
    session.approvedAt = now;
    session.lastActivityAt = now;
    session.expiresAt = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    await session.save();

    logSecurityEvent('SESSION_APPROVED', {
      sessionId: session.sessionId,
      tableNumber: session.tableNumber,
      approvedBy: req.user?.username,
    });

    return res.json(session);
  } catch (err) {
    return next(err);
  }
});

// Staff force-closes a dining session -> CLOSED
router.post('/sessions/:sessionId/close', requirePermission('sessions:close'), csrfProtection, async (req, res, next) => {
  try {
    const session = await DiningSession.findOne({ sessionId: req.params.sessionId });
    if (!session) return res.status(404).json({ error: 'Dining session not found' });

    session.status = 'CLOSED';
    session.closedAt = new Date();
    await session.save();

    logSecurityEvent('SESSION_CLOSED', {
      sessionId: session.sessionId,
      tableNumber: session.tableNumber,
      closedBy: req.user?.username,
    });

    return res.json(session);
  } catch (err) {
    return next(err);
  }
});

// Helper to validate a guest's active dining session
async function validateGuestDiningSession(sessionId, guestToken) {
  const session = await DiningSession.findOne({ sessionId });
  if (!session) return { ok: false, status: 404, error: 'Dining session not found' };
  if (session.guestToken !== guestToken) {
    return { ok: false, status: 403, error: 'Invalid guest token for this dining session' };
  }
  if (session.status !== 'OPEN') {
    return { ok: false, status: 403, error: `Dining session is ${session.status}; access ended` };
  }
  const now = new Date();
  if (session.expiresAt && session.expiresAt < now) {
    session.status = 'CLOSED';
    session.closedAt = now;
    await session.save();
    return { ok: false, status: 403, error: 'Dining session expired' };
  }
  const idleMs = now.getTime() - new Date(session.lastActivityAt).getTime();
  if (idleMs > session.idleTimeoutMinutes * 60 * 1000) {
    session.status = 'CLOSED';
    session.closedAt = now;
    await session.save();
    return { ok: false, status: 403, error: 'Dining session timed out due to inactivity' };
  }
  session.lastActivityAt = now;
  await session.save();
  return { ok: true, session };
}

// Scenario 1 (A01): IDOR / BOLA on GET /api/tables/:id/orders
router.get('/tables/:id/orders', async (req, res, next) => {
  try {
    const idParam = req.params.id;
    const isNum = /^\d+$/.test(idParam);

    if (isEnabled('SECURE_IDOR') && isNum && !(req.user && req.permissions.includes('orders:read'))) {
      // SECURE (A01): Reject sequential table numbers for guests; require UUID + active DiningSession.
      return res.status(403).json({ error: 'Sequential table IDs are disabled. Use your dining session.' });
    }

    const table = isNum
      ? await Table.findOne({ tableNumber: Number(idParam) })
      : await Table.findOne({ uuid: idParam });

    if (!table) {
      return res.status(404).json({ error: 'Table not found' });
    }

    if (!isEnabled('SECURE_IDOR')) {
      // VULNERABLE (A01): No ownership or dining-session check.
      // Even when queried by UUID (?id=<uuid>), returns all historical orders at this table.
      const orders = await Order.find({ tableNumber: table.tableNumber }).sort({ createdAt: -1 });
      return res.json({ table, orders });
    }

    // SECURE (A01): Staff with orders:read may view table orders; guests MUST present an active DiningSession.
    if (req.user && req.permissions.includes('orders:read')) {
      const orders = await Order.find({ tableNumber: table.tableNumber }).sort({ createdAt: -1 });
      return res.json({ table, orders });
    }

    const sessionId = req.headers['x-dining-session'] || req.query.sessionId;
    const guestToken = req.headers['x-guest-token'];

    if (!sessionId || !guestToken) {
      logSecurityEvent('ACCESS_DENIED', {
        severity: 'WARN',
        reason: 'Missing dining session credentials for table orders',
        tableNumber: table.tableNumber,
      });
      return res.status(401).json({ error: 'Active dining session and guest token required' });
    }

    const check = await validateGuestDiningSession(String(sessionId), String(guestToken));
    if (!check.ok) {
      return res.status(check.status).json({ error: check.error });
    }

    if (check.session.tableNumber !== table.tableNumber) {
      return res.status(403).json({ error: 'Dining session does not belong to this table' });
    }

    // Only return orders belonging to THIS dining session, never previous guests' history!
    const orders = await Order.find({ sessionId: check.session.sessionId }).sort({ createdAt: -1 });
    return res.json({ table, session: { sessionId: check.session.sessionId, status: check.session.status }, orders });
  } catch (err) {
    return next(err);
  }
});

router.get('/sessions/:sessionId/status', async (req, res, next) => {
  try {
    const session = await DiningSession.findOne({ sessionId: req.params.sessionId });
    if (!session) return res.status(404).json({ error: 'Dining session not found' });
    return res.json({
      sessionId: session.sessionId,
      tableNumber: session.tableNumber,
      status: session.status,
      billRequested: session.billRequested,
      expiresAt: session.expiresAt,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/sessions/:sessionId/request-bill', async (req, res, next) => {
  try {
    const session = await DiningSession.findOne({ sessionId: req.params.sessionId });
    if (!session) return res.status(404).json({ error: 'Dining session not found' });
    session.billRequested = true;
    await session.save();
    return res.json({ ok: true, billRequested: true });
  } catch (err) {
    return next(err);
  }
});

router.post('/sessions/:sessionId/feedback', async (req, res, next) => {
  try {
    const session = await DiningSession.findOne({ sessionId: req.params.sessionId });
    if (!session) return res.status(404).json({ error: 'Dining session not found' });
    session.feedbackRating = Number(req.body?.rating || 5);
    session.feedbackComment = String(req.body?.comment || '').slice(0, 300);
    await session.save();
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

router.get('/sessions/:sessionId/orders', async (req, res, next) => {
  try {
    const { sessionId } = req.params;
    if (isEnabled('SECURE_IDOR') && !(req.user && req.permissions.includes('orders:read'))) {
      const guestToken = req.headers['x-guest-token'];
      if (!guestToken) {
        return res.status(401).json({ error: 'Guest token required' });
      }
      const check = await validateGuestDiningSession(sessionId, String(guestToken));
      if (!check.ok) {
        return res.status(check.status).json({ error: check.error });
      }
    }
    const orders = await Order.find({ sessionId }).sort({ createdAt: -1 });
    return res.json({ sessionId, orders });
  } catch (err) {
    return next(err);
  }
});

module.exports = { router, validateGuestDiningSession };
