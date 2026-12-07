const express = require('express');
const { getSqliteDb } = require('../db/sqlite');
const { isEnabled } = require('../config/securitySwitches');
const { requirePermission } = require('../middleware/auth');

const router = express.Router();

const ALLOWED_SORT_COLUMNS = new Set(['id', 'item_name', 'category', 'quantity_sold', 'revenue', 'sold_date']);

// Scenario 5 (A05): SQL Injection in SQLite sales report
router.get('/report', requirePermission('reports:read'), (req, res, next) => {
  try {
    const db = getSqliteDb();
    const item = req.query.item !== undefined ? String(req.query.item) : '';
    const sort = req.query.sort !== undefined ? String(req.query.sort) : 'id';

    if (!isEnabled('SECURE_SQL')) {
      // VULNERABLE (A05): Builds SQL by string concatenation; UNION SELECT reaches internal_secrets table.
      const sql =
        "SELECT id, item_name, category, quantity_sold, revenue, sold_date FROM sales_report WHERE item_name LIKE '%" +
        item +
        "%' ORDER BY " +
        sort;
      const rows = db.prepare(sql).all();
      return res.json({ query: sql, rows });
    }

    // SECURE (A05): Parameterized query for value + strict allow-list for ORDER BY column.
    if (!ALLOWED_SORT_COLUMNS.has(sort)) {
      return res.status(400).json({ error: 'Invalid sort column' });
    }

    const stmt = db.prepare(
      `SELECT id, item_name, category, quantity_sold, revenue, sold_date FROM sales_report WHERE item_name LIKE ? ORDER BY ${sort}`
    );
    const rows = stmt.all(`%${item}%`);
    return res.json({ rows });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
