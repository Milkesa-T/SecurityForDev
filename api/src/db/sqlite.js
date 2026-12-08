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
    ['Doro Wat', 'Main', 18, 9360.0, '2026-11-18'],
    ['Beyaynetu Platter', 'Platter', 24, 11040.0, '2026-11-18'],
    ['Kitfo', 'Main', 14, 8120.0, '2026-11-22'],
    ['Tibs', 'Main', 21, 11340.0, '2026-11-22'],
    ['Tej (Honey Wine)', 'Drink', 32, 7680.0, '2026-11-25'],
    ['Ethiopian Coffee (Buna)', 'Drink', 48, 5280.0, '2026-11-25'],
    ['Doro Wat', 'Main', 25, 13000.0, '2026-11-29'],
    ['Beyaynetu Platter', 'Platter', 31, 14260.0, '2026-11-29'],
    ['Injera Basket', 'Main', 44, 5280.0, '2026-12-01'],
    ['Kitfo', 'Main', 19, 11020.0, '2026-12-01'],
    ['Tibs', 'Main', 27, 14580.0, '2026-12-03'],
    ['Baklava', 'Dessert', 22, 3960.0, '2026-12-03'],
    ['Ethiopian Coffee (Buna)', 'Drink', 61, 6710.0, '2026-12-05'],
    ['Tej (Honey Wine)', 'Drink', 39, 9360.0, '2026-12-05'],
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
