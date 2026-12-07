const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

const SQLITE_PATH = process.env.SQLITE_PATH || path.join(__dirname, '../../data/sales.db');

let db;

function getSqliteDb() {
  if (db) return db;
  const dir = path.dirname(SQLITE_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  db = new Database(SQLITE_PATH);
  initSqliteSchema(db);
  return db;
}

function initSqliteSchema(database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS sales_report (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_name TEXT NOT NULL,
      category TEXT NOT NULL,
      quantity_sold INTEGER NOT NULL,
      revenue REAL NOT NULL,
      sold_date TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS internal_secrets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      secret_key TEXT NOT NULL,
      secret_value TEXT NOT NULL
    );
  `);
}

function seedSqliteData(database) {
  database.exec('DELETE FROM sales_report; DELETE FROM internal_secrets;');

  const insertSale = database.prepare(
    'INSERT INTO sales_report (item_name, category, quantity_sold, revenue, sold_date) VALUES (?, ?, ?, ?, ?)'
  );
  const rows = [
    ['Doro Wat', 'Main', 42, 756.0, '2026-12-01'],
    ['Kitfo', 'Main', 28, 532.0, '2026-12-01'],
    ['Beyaynetu Platter', 'Platter', 55, 935.0, '2026-12-02'],
    ['Tibs', 'Main', 36, 612.0, '2026-12-02'],
    ['Tej (Honey Wine)', 'Drink', 64, 512.0, '2026-12-03'],
    ['Ethiopian Coffee (Buna)', 'Drink', 89, 356.0, '2026-12-03'],
  ];
  for (const r of rows) {
    insertSale.run(...r);
  }

  const insertSecret = database.prepare(
    'INSERT INTO internal_secrets (secret_key, secret_value) VALUES (?, ?)'
  );
  insertSecret.run('POS_API_KEY', 'sk_fake_pos_99123_demo');
  insertSecret.run('WORKSHOP_FLAG', 'FLAG{sqli_union_sqlite_secrets}');
}

module.exports = { getSqliteDb, seedSqliteData };
