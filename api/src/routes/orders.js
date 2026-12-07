const express = require('express');
const { z } = require('zod');
const Order = require('../models/Order');
const MenuItem = require('../models/MenuItem');
const DiningSession = require('../models/DiningSession');
const { isEnabled } = require('../config/securitySwitches');
const { requirePermission } = require('../middleware/auth');
const { csrfProtection } = require('../middleware/csrf');
const { validateGuestDiningSession } = require('./tablesAndSessions');
const { logSecurityEvent } = require('../utils/logger');

const router = express.Router();

const createOrderSchema = z.object({
  tableNumber: z.number().int().min(1).max(5),
  sessionId: z.string().min(1).optional(),
  items: z
    .array(
      z.object({
        menuItemId: z.string().min(1),
        quantity: z.number().int().min(1).max(20),
      })
    )
    .min(1)
    .max(30),
  note: z.string().max(250).optional().default(''),
});

// Place a new order (Guest)
router.post('/orders', async (req, res, next) => {
  try {
    // Check dining session when SECURE_IDOR is enabled
    const sessionId = req.body?.sessionId || req.headers['x-dining-session'];
    if (isEnabled('SECURE_IDOR')) {
      const guestToken = req.headers['x-guest-token'];
      if (!sessionId || !guestToken) {
        return res.status(401).json({ error: 'Active dining session and guest token required to order' });
      }
      const check = await validateGuestDiningSession(String(sessionId), String(guestToken));
      if (!check.ok) {
        return res.status(check.status).json({ error: check.error });
      }
    }

    if (!isEnabled('SECURE_VALIDATION')) {
      // VULNERABLE (A06, A08): Trusts client-supplied price, negative quantities, and total.
      const { tableNumber, items, total, note } = req.body;
      const order = await Order.create({
        tableNumber: Number(tableNumber),
        sessionId: sessionId || null,
        items: Array.isArray(items) ? items : [],
        total: Number(total),
        note: note ? String(note) : '',
        status: 'PLACED',
      });

      const manipulated =
        Number(total) <= 0 ||
        (Array.isArray(items) && items.some((i) => Number(i.quantity) <= 0 || Number(i.price) < 1));

      return res.status(201).json({
        order,
        ...(manipulated ? { flag: 'FLAG{client_trusted_price_tampering}' } : {}),
      });
    }

    // SECURE (A06, A08): Validate structure/types with Zod and compute prices & total server-side from MongoDB.
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      logSecurityEvent('VALIDATION_FAILED', {
        severity: 'WARN',
        path: req.originalUrl,
        issues: parsed.error.issues.map((i) => i.message),
      });
      return res.status(400).json({ error: 'Invalid order input', details: parsed.error.issues });
    }

    const authoritativeItems = [];
    let computedTotal = 0;

    for (const reqItem of parsed.data.items) {
      const menuDoc = await MenuItem.findById(reqItem.menuItemId);
      if (!menuDoc || !menuDoc.available) {
        return res.status(400).json({ error: `Menu item unavailable: ${reqItem.menuItemId}` });
      }
      authoritativeItems.push({
        menuItemId: menuDoc._id,
        name: menuDoc.name,
        price: menuDoc.price,
        quantity: reqItem.quantity,
      });
      computedTotal += menuDoc.price * reqItem.quantity;
    }

    const order = await Order.create({
      tableNumber: parsed.data.tableNumber,
      sessionId: sessionId || null,
      items: authoritativeItems,
      total: Number(computedTotal.toFixed(2)),
      note: parsed.data.note,
      status: 'PLACED',
    });

    return res.status(201).json({ order });
  } catch (err) {
    return next(err);
  }
});

// Staff: list all orders (Kitchen & Cashier)
router.get('/orders', requirePermission('orders:read'), async (req, res, next) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 }).limit(100);
    return res.json(orders);
  } catch (err) {
    return next(err);
  }
});

// Kitchen: update order status
router.patch('/orders/:id/status', requirePermission('orders:update_status'), csrfProtection, async (req, res, next) => {
  try {
    const { status } = req.body;
    const allowed = ['PLACED', 'PREPARING', 'READY', 'SERVED'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: 'Invalid order status' });
    }
    const order = await Order.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!order) return res.status(404).json({ error: 'Order not found' });
    return res.json(order);
  } catch (err) {
    return next(err);
  }
});

// Cashier: mark bill paid (Scenario 8: CSRF target)
router.post('/orders/:id/pay', requirePermission('orders:mark_paid'), csrfProtection, async (req, res, next) => {
  try {
    const order = await Order.findByIdAndUpdate(req.params.id, { status: 'PAID' }, { new: true });
    if (!order) return res.status(404).json({ error: 'Order not found' });

    // When a bill is paid, settle the associated dining session so guest access ends (Scenario 1)
    if (order.sessionId) {
      await DiningSession.updateOne(
        { sessionId: order.sessionId },
        { $set: { status: 'BILL_SETTLED', settledAt: new Date() } }
      );
      logSecurityEvent('SESSION_SETTLED', {
        sessionId: order.sessionId,
        orderId: order._id.toString(),
        cashier: req.user?.username,
      });
    }

    return res.json({ ok: true, order });
  } catch (err) {
    return next(err);
  }
});

// Cashier: refund order (Scenario 8: CSRF target)
router.post('/orders/:id/refund', requirePermission('orders:refund'), csrfProtection, async (req, res, next) => {
  try {
    const order = await Order.findByIdAndUpdate(req.params.id, { status: 'REFUNDED' }, { new: true });
    if (!order) return res.status(404).json({ error: 'Order not found' });

    logSecurityEvent('ORDER_REFUNDED', {
      orderId: order._id.toString(),
      cashier: req.user?.username,
      total: order.total,
    });

    return res.json({
      ok: true,
      order,
      ...(!isEnabled('SECURE_CSRF') ? { flag: 'FLAG{csrf_cashier_refund_forged}' } : {}),
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
