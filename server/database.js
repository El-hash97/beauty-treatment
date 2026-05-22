const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

// Returns all rows as array
const query = (sql, params = []) => pool.query(sql, params).then(r => r.rows);

// Returns first row or null
const queryOne = (sql, params = []) => pool.query(sql, params).then(r => r.rows[0] || null);

// Returns { changes, lastInsertId } — use RETURNING id in INSERT
const queryRun = (sql, params = []) => pool.query(sql, params).then(r => ({
  changes: r.rowCount,
  lastInsertId: r.rows[0]?.id || null,
}));

let dbInitPromise = null;

function ensureDb() {
  if (!dbInitPromise) dbInitPromise = initDatabase().catch(err => {
    dbInitPromise = null; // allow retry on failure
    throw err;
  });
  return dbInitPromise;
}

async function initDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS store_info (
      id INTEGER PRIMARY KEY DEFAULT 1,
      name TEXT NOT NULL DEFAULT 'SKS Beauty Treatment',
      phone TEXT DEFAULT '',
      address TEXT DEFAULT '',
      instagram TEXT DEFAULT '',
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('owner', 'kasir')),
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS categories (
      id SERIAL PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS treatments (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      price DOUBLE PRECISION NOT NULL,
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      description TEXT DEFAULT '',
      image_url TEXT DEFAULT NULL,
      active INTEGER DEFAULT 1,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS members (
      id SERIAL PRIMARY KEY,
      member_id TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      phone TEXT DEFAULT '',
      total_transactions INTEGER DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS discount_presets (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('percentage', 'fixed')),
      value DOUBLE PRECISION NOT NULL,
      description TEXT DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id SERIAL PRIMARY KEY,
      customer_type TEXT NOT NULL CHECK(customer_type IN ('member', 'non_member')),
      member_db_id INTEGER REFERENCES members(id) ON DELETE SET NULL,
      member_id_text TEXT DEFAULT '',
      customer_name TEXT DEFAULT '',
      customer_phone TEXT DEFAULT '',
      subtotal DOUBLE PRECISION NOT NULL,
      discount_type TEXT,
      discount_value DOUBLE PRECISION DEFAULT 0,
      discount_amount DOUBLE PRECISION DEFAULT 0,
      discount_reason TEXT DEFAULT '',
      total DOUBLE PRECISION NOT NULL,
      payment_method TEXT NOT NULL CHECK(payment_method IN ('cash', 'qris', 'transfer')),
      bank_name TEXT DEFAULT '',
      cashier_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      cashier_name TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS transaction_items (
      id SERIAL PRIMARY KEY,
      transaction_id INTEGER NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
      treatment_id INTEGER REFERENCES treatments(id) ON DELETE SET NULL,
      treatment_name TEXT NOT NULL,
      treatment_category TEXT DEFAULT '',
      price DOUBLE PRECISION NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1
    );
  `);

  await seedDefaults();
}

async function seedDefaults() {
  const { rows: [{ c }] } = await pool.query('SELECT COUNT(*) as c FROM users');
  if (Number(c) === 0) {
    const hash = bcrypt.hashSync('6969', 10);
    await pool.query(
      'INSERT INTO users (username, password, name, role) VALUES ($1, $2, $3, $4)',
      ['christy', hash, 'Christy', 'owner']
    );
  }

  const { rows: [storeRow] } = await pool.query('SELECT COUNT(*) as c FROM store_info');
  if (Number(storeRow.c) === 0) {
    await pool.query(
      'INSERT INTO store_info (id, name, phone, address, instagram) VALUES (1, $1, $2, $3, $4)',
      ['SKS Beauty Treatment', '+62 812 3456 7890', 'Jl. Kecantikan No. 1, Jakarta Selatan', '@sksbeautytreatment']
    );
  }

  const { rows: [catRow] } = await pool.query('SELECT COUNT(*) as c FROM categories');
  if (Number(catRow.c) === 0) {
    for (const name of ['Basic Treatment', 'Acne Treatment', 'Brightening Treatment', 'Advanced Treatment', 'Premium Treatment', 'Refreshing Treatment']) {
      await pool.query('INSERT INTO categories (name) VALUES ($1)', [name]);
    }
  }

  const { rows: [treatRow] } = await pool.query('SELECT COUNT(*) as c FROM treatments');
  if (Number(treatRow.c) === 0) {
    const getCat = async (name) => {
      const { rows } = await pool.query('SELECT id FROM categories WHERE name = $1', [name]);
      return rows[0]?.id;
    };
    const items = [
      ['Basic Facial', 85000, 'Basic Treatment', 'Pembersihan wajah dasar dengan steam dan masker'],
      ['Deep Cleansing Facial', 120000, 'Basic Treatment', 'Pembersihan mendalam dengan ekstrasi komedo'],
      ['Acne Treatment Basic', 150000, 'Acne Treatment', 'Perawatan jerawat dengan serum khusus'],
      ['Acne Treatment Advanced', 200000, 'Acne Treatment', 'Perawatan jerawat intensif dengan LED therapy'],
      ['Brightening Facial', 175000, 'Brightening Treatment', 'Mencerahkan kulit dengan vitamin C serum'],
      ['Brightening + Peeling', 250000, 'Brightening Treatment', 'Kombinasi brightening dan chemical peeling ringan'],
      ['Advanced Anti-Aging', 350000, 'Advanced Treatment', 'Perawatan anti-penuaan dengan kolagen premium'],
      ['Gold Facial Treatment', 450000, 'Advanced Treatment', 'Perawatan mewah dengan masker emas 24K'],
    ];
    for (const [name, price, catName, desc] of items) {
      const catId = await getCat(catName);
      await pool.query(
        'INSERT INTO treatments (name, price, category_id, description) VALUES ($1, $2, $3, $4)',
        [name, price, catId, desc]
      );
    }
  }

  const { rows: [discRow] } = await pool.query('SELECT COUNT(*) as c FROM discount_presets');
  if (Number(discRow.c) === 0) {
    await pool.query(
      'INSERT INTO discount_presets (name, type, value, description) VALUES ($1, $2, $3, $4)',
      ['Diskon Member', 'percentage', 10, 'Diskon khusus pelanggan member']
    );
    await pool.query(
      'INSERT INTO discount_presets (name, type, value, description) VALUES ($1, $2, $3, $4)',
      ['Holiday Special', 'fixed', 50000, 'Diskon spesial hari raya']
    );
  }
}

module.exports = { pool, query, queryOne, queryRun, ensureDb, initDatabase };
