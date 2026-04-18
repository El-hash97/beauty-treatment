const express = require('express');
const { prepare } = require('../database');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

function getTransaction(id) {
  const tx = prepare('SELECT * FROM transactions WHERE id = ?').get(id);
  if (!tx) return null;
  tx.items = prepare('SELECT * FROM transaction_items WHERE transaction_id = ?').all(id);
  return tx;
}

router.get('/', authenticate, (req, res) => {
  const { date_from, date_to, limit = 200 } = req.query;
  let query = 'SELECT * FROM transactions';
  const params = [];

  if (date_from || date_to) {
    query += ' WHERE';
    if (date_from) { query += ' date(created_at) >= ?'; params.push(date_from); }
    if (date_from && date_to) query += ' AND';
    if (date_to) { query += ' date(created_at) <= ?'; params.push(date_to); }
  }

  query += ' ORDER BY created_at DESC LIMIT ?';
  params.push(Number(limit));

  const txs = prepare(query).all(...params);
  txs.forEach(tx => { tx.items = prepare('SELECT * FROM transaction_items WHERE transaction_id = ?').all(tx.id); });
  res.json(txs);
});

router.get('/summary', authenticate, (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  const todayRevenue = prepare("SELECT COALESCE(SUM(total),0) as total FROM transactions WHERE date(created_at) = ?").get(today);
  const todayCount = prepare("SELECT COUNT(*) as count FROM transactions WHERE date(created_at) = ?").get(today);
  const totalMembers = prepare('SELECT COUNT(*) as count FROM members').get();
  const totalTreatments = prepare('SELECT COUNT(*) as count FROM treatments WHERE active = 1').get();

  const monthly = prepare(`
    SELECT strftime('%Y-%m', created_at) as month, SUM(total) as revenue, COUNT(*) as count
    FROM transactions
    GROUP BY month ORDER BY month DESC LIMIT 6
  `).all();

  res.json({
    today_revenue: todayRevenue.total,
    today_count: todayCount.count,
    total_members: totalMembers.count,
    total_treatments: totalTreatments.count,
    monthly_summary: monthly,
  });
});

router.get('/analytics', authenticate, (req, res) => {
  // Last 7 days revenue (fill missing days with 0)
  const rawDaily = prepare(`
    SELECT date(created_at) as date,
           COALESCE(SUM(total), 0) as revenue,
           COUNT(*) as count
    FROM transactions
    WHERE date(created_at) >= date('now', '-6 days')
    GROUP BY date(created_at)
    ORDER BY date ASC
  `).all();

  const daily = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const key = d.toISOString().split('T')[0];
    const found = rawDaily.find(r => r.date === key);
    daily.push({ date: key, revenue: found?.revenue || 0, count: found?.count || 0 });
  }

  const topTreatments = prepare(`
    SELECT treatment_name as name,
           SUM(quantity) as qty,
           SUM(price * quantity) as revenue
    FROM transaction_items
    GROUP BY treatment_name
    ORDER BY qty DESC LIMIT 7
  `).all();

  const paymentBreakdown = prepare(`
    SELECT payment_method as method, COUNT(*) as count, SUM(total) as total
    FROM transactions GROUP BY payment_method
  `).all();

  const customerBreakdown = prepare(`
    SELECT customer_type as type, COUNT(*) as count
    FROM transactions GROUP BY customer_type
  `).all();

  res.json({ daily, topTreatments, paymentBreakdown, customerBreakdown });
});

router.get('/:id', authenticate, (req, res) => {
  const tx = getTransaction(req.params.id);
  if (!tx) return res.status(404).json({ error: 'Transaksi tidak ditemukan' });
  res.json(tx);
});

router.post('/', authenticate, (req, res) => {
  const { customer_type, member_id_text, customer_name, customer_phone, items, discount, payment_method, bank_name } = req.body;

  if (!items?.length) return res.status(400).json({ error: 'Keranjang kosong' });
  if (!payment_method) return res.status(400).json({ error: 'Metode pembayaran wajib dipilih' });

  const subtotal = items.reduce((s, i) => s + (i.price * i.quantity), 0);
  let discount_amount = 0, discount_type = null, discount_value = 0, discount_reason = '';

  if (discount) {
    discount_type = discount.type;
    discount_value = discount.value;
    discount_reason = discount.reason || '';
    discount_amount = discount_type === 'percentage'
      ? Math.round(subtotal * discount_value / 100)
      : Math.min(discount_value, subtotal);
  }

  const total = subtotal - discount_amount;

  let member_db_id = null;
  if (customer_type === 'member' && member_id_text) {
    const m = prepare('SELECT id FROM members WHERE member_id = ?').get(member_id_text.toUpperCase());
    if (m) {
      member_db_id = m.id;
      prepare('UPDATE members SET total_transactions = total_transactions + 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(m.id);
    }
  }

  const txResult = prepare(`
    INSERT INTO transactions
      (customer_type, member_db_id, member_id_text, customer_name, customer_phone,
       subtotal, discount_type, discount_value, discount_amount, discount_reason,
       total, payment_method, bank_name, cashier_id, cashier_name)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    customer_type, member_db_id,
    member_id_text?.toUpperCase() || '',
    customer_name?.trim() || '',
    customer_phone?.trim() || '',
    subtotal, discount_type, discount_value, discount_amount, discount_reason,
    total, payment_method,
    bank_name?.trim() || '',
    req.user.id, req.user.name
  );

  const txId = txResult.lastInsertRowid;
  const insItem = prepare(`
    INSERT INTO transaction_items (transaction_id, treatment_id, treatment_name, treatment_category, price, quantity)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  for (const item of items) {
    insItem.run(txId, item.id || null, item.name, item.category || '', item.price, item.quantity);
  }

  res.status(201).json(getTransaction(txId));
});

router.delete('/:id', authenticate, (req, res) => {
  const { id } = req.params;
  const tx = prepare('SELECT * FROM transactions WHERE id = ?').get(id);
  if (!tx) return res.status(404).json({ error: 'Transaksi tidak ditemukan' });

  if (tx.member_db_id) {
    prepare('UPDATE members SET total_transactions = MAX(0, total_transactions - 1) WHERE id = ?').run(tx.member_db_id);
  }
  prepare('DELETE FROM transactions WHERE id = ?').run(id);
  res.json({ success: true });
});

module.exports = router;
