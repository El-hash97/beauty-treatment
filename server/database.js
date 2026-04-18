const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const bcrypt = require('bcryptjs');

const dbPath = path.join(__dirname, '../data/kasir_sks.db');
const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA foreign_keys = ON');

function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS store_info (
      id INTEGER PRIMARY KEY DEFAULT 1,
      name TEXT NOT NULL DEFAULT 'SKS Beauty Treatment',
      phone TEXT DEFAULT '',
      address TEXT DEFAULT '',
      instagram TEXT DEFAULT '',
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('owner', 'kasir')),
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS treatments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      price REAL NOT NULL,
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      description TEXT DEFAULT '',
      active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      member_id TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      phone TEXT DEFAULT '',
      total_transactions INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS discount_presets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('percentage', 'fixed')),
      value REAL NOT NULL,
      description TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_type TEXT NOT NULL CHECK(customer_type IN ('member', 'non_member')),
      member_db_id INTEGER REFERENCES members(id) ON DELETE SET NULL,
      member_id_text TEXT DEFAULT '',
      customer_name TEXT DEFAULT '',
      customer_phone TEXT DEFAULT '',
      subtotal REAL NOT NULL,
      discount_type TEXT,
      discount_value REAL DEFAULT 0,
      discount_amount REAL DEFAULT 0,
      discount_reason TEXT DEFAULT '',
      total REAL NOT NULL,
      payment_method TEXT NOT NULL CHECK(payment_method IN ('cash', 'qris', 'transfer')),
      bank_name TEXT DEFAULT '',
      cashier_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      cashier_name TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS transaction_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      transaction_id INTEGER NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
      treatment_id INTEGER REFERENCES treatments(id) ON DELETE SET NULL,
      treatment_name TEXT NOT NULL,
      treatment_category TEXT DEFAULT '',
      price REAL NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1
    );
  `);

  // Migrations – safe to run repeatedly
  try { db.exec('ALTER TABLE treatments ADD COLUMN image_url TEXT DEFAULT NULL'); } catch {}

  seedDefaults();
}

// Helper: convert BigInt values to Number in result objects
function normalize(row) {
  if (!row || typeof row !== 'object') return row;
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    out[k] = typeof v === 'bigint' ? Number(v) : v;
  }
  return out;
}
function normalizeAll(rows) {
  return rows.map(normalize);
}

// Wrap db.prepare to auto-normalize BigInt results
const _prepare = db.prepare.bind(db);
function prepare(sql) {
  const stmt = _prepare(sql);
  return {
    run:  (...a) => { const r = stmt.run(...a); return { changes: Number(r.changes), lastInsertRowid: Number(r.lastInsertRowid) }; },
    get:  (...a) => normalize(stmt.get(...a)),
    all:  (...a) => normalizeAll(stmt.all(...a)),
  };
}

function seedDefaults() {
  const userCount = prepare('SELECT COUNT(*) as c FROM users').get();
  if (userCount.c === 0) {
    const hash = bcrypt.hashSync('6969', 10);
    prepare('INSERT INTO users (username, password, name, role) VALUES (?, ?, ?, ?)').run('christy', hash, 'Christy', 'owner');
  }

  const storeCount = prepare('SELECT COUNT(*) as c FROM store_info').get();
  if (storeCount.c === 0) {
    prepare('INSERT INTO store_info (id, name, phone, address, instagram) VALUES (1, ?, ?, ?, ?)').run(
      'SKS Beauty Treatment', '+62 812 3456 7890', 'Jl. Kecantikan No. 1, Jakarta Selatan', '@sksbeautytreatment'
    );
  }

  const catCount = prepare('SELECT COUNT(*) as c FROM categories').get();
  if (catCount.c === 0) {
    const ins = prepare('INSERT INTO categories (name) VALUES (?)');
    ['Basic Treatment', 'Acne Treatment', 'Brightening Treatment', 'Advanced Treatment', 'Premium Treatment', 'Refreshing Treatment']
      .forEach(n => ins.run(n));
  }

  const treatCount = prepare('SELECT COUNT(*) as c FROM treatments').get();
  if (treatCount.c === 0) {
    const getCat = name => prepare('SELECT id FROM categories WHERE name = ?').get(name)?.id;
    const ins = prepare('INSERT INTO treatments (name, price, category_id, description) VALUES (?, ?, ?, ?)');
    [
      ['Basic Facial', 85000, getCat('Basic Treatment'), 'Pembersihan wajah dasar dengan steam dan masker'],
      ['Deep Cleansing Facial', 120000, getCat('Basic Treatment'), 'Pembersihan mendalam dengan ekstrasi komedo'],
      ['Acne Treatment Basic', 150000, getCat('Acne Treatment'), 'Perawatan jerawat dengan serum khusus'],
      ['Acne Treatment Advanced', 200000, getCat('Acne Treatment'), 'Perawatan jerawat intensif dengan LED therapy'],
      ['Brightening Facial', 175000, getCat('Brightening Treatment'), 'Mencerahkan kulit dengan vitamin C serum'],
      ['Brightening + Peeling', 250000, getCat('Brightening Treatment'), 'Kombinasi brightening dan chemical peeling ringan'],
      ['Advanced Anti-Aging', 350000, getCat('Advanced Treatment'), 'Perawatan anti-penuaan dengan kolagen premium'],
      ['Gold Facial Treatment', 450000, getCat('Advanced Treatment'), 'Perawatan mewah dengan masker emas 24K'],
    ].forEach(t => ins.run(...t));
  }

  const discCount = prepare('SELECT COUNT(*) as c FROM discount_presets').get();
  if (discCount.c === 0) {
    const ins = prepare('INSERT INTO discount_presets (name, type, value, description) VALUES (?, ?, ?, ?)');
    ins.run('Diskon Member', 'percentage', 10, 'Diskon khusus pelanggan member');
    ins.run('Holiday Special', 'fixed', 50000, 'Diskon spesial hari raya');
  }
}

module.exports = { db, prepare, initDatabase };
