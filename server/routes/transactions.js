const express = require('express');
const { query, queryOne, queryRun } = require('../database');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

async function getTransaction(id) {
  const tx = await queryOne('SELECT * FROM transactions WHERE id = $1', [id]);
  if (!tx) return null;
  tx.items = await query('SELECT * FROM transaction_items WHERE transaction_id = $1', [id]);
  return tx;
}

router.get('/', authenticate, async (req, res) => {
  try {
    const { date_from, date_to, limit = 200 } = req.query;
    let sql = 'SELECT * FROM transactions';
    const params = [];
    const conditions = [];
    let idx = 1;

    if (date_from) { conditions.push(`created_at::date >= $${idx++}`); params.push(date_from); }
    if (date_to)   { conditions.push(`created_at::date <= $${idx++}`); params.push(date_to); }
    if (conditions.length) sql += ' WHERE ' + conditions.join(' AND ');

    sql += ` ORDER BY created_at DESC LIMIT $${idx}`;
    params.push(Number(limit));

    const txs = await query(sql, params);
    for (const tx of txs) {
      tx.items = await query('SELECT * FROM transaction_items WHERE transaction_id = $1', [tx.id]);
    }
    res.json(txs);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

router.get('/summary', authenticate, async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const [todayRevenue, todayCount, totalMembers, totalTreatments, monthly] = await Promise.all([
      queryOne('SELECT COALESCE(SUM(total),0) as total FROM transactions WHERE created_at::date = $1', [today]),
      queryOne('SELECT COUNT(*) as count FROM transactions WHERE created_at::date = $1', [today]),
      queryOne('SELECT COUNT(*) as count FROM members'),
      queryOne('SELECT COUNT(*) as count FROM treatments WHERE active = 1'),
      query(`
        SELECT TO_CHAR(created_at, 'YYYY-MM') as month, SUM(total) as revenue, COUNT(*) as count
        FROM transactions
        GROUP BY month ORDER BY month DESC LIMIT 6
      `),
    ]);

    res.json({
      today_revenue: Number(todayRevenue.total),
      today_count: Number(todayCount.count),
      total_members: Number(totalMembers.count),
      total_treatments: Number(totalTreatments.count),
      monthly_summary: monthly,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

router.get('/analytics', authenticate, async (req, res) => {
  try {
    const [rawDaily, topTreatments, paymentBreakdown, customerBreakdown] = await Promise.all([
      query(`
        SELECT created_at::date as date,
               COALESCE(SUM(total), 0) as revenue,
               COUNT(*) as count
        FROM transactions
        WHERE created_at::date >= CURRENT_DATE - INTERVAL '6 days'
        GROUP BY created_at::date
        ORDER BY date ASC
      `),
      query(`
        SELECT treatment_name as name,
               SUM(quantity) as qty,
               SUM(price * quantity) as revenue
        FROM transaction_items
        GROUP BY treatment_name
        ORDER BY qty DESC LIMIT 7
      `),
      query(`
        SELECT payment_method as method, COUNT(*) as count, SUM(total) as total
        FROM transactions GROUP BY payment_method
      `),
      query(`
        SELECT customer_type as type, COUNT(*) as count
        FROM transactions GROUP BY customer_type
      `),
    ]);

    const daily = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const key = d.toISOString().split('T')[0];
      const found = rawDaily.find(r => {
        const rowDate = r.date instanceof Date ? r.date.toISOString().split('T')[0] : String(r.date).split('T')[0];
        return rowDate === key;
      });
      daily.push({ date: key, revenue: found ? Number(found.revenue) : 0, count: found ? Number(found.count) : 0 });
    }

    res.json({ daily, topTreatments, paymentBreakdown, customerBreakdown });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

router.get('/:id', authenticate, async (req, res) => {
  try {
    const tx = await getTransaction(req.params.id);
    if (!tx) return res.status(404).json({ error: 'Transaksi tidak ditemukan' });
    res.json(tx);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

router.post('/', authenticate, async (req, res) => {
  const { customer_type, member_id_text, customer_name, customer_phone, items, discount, payment_method, bank_name } = req.body;

  if (!items?.length) return res.status(400).json({ error: 'Keranjang kosong' });
  if (!payment_method) return res.status(400).json({ error: 'Metode pembayaran wajib dipilih' });

  try {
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
      const m = await queryOne('SELECT id FROM members WHERE member_id = $1', [member_id_text.toUpperCase()]);
      if (m) {
        member_db_id = m.id;
        await queryRun(
          'UPDATE members SET total_transactions = total_transactions + 1, updated_at = NOW() WHERE id = $1',
          [m.id]
        );
      }
    }

    const txResult = await queryRun(`
      INSERT INTO transactions
        (customer_type, member_db_id, member_id_text, customer_name, customer_phone,
         subtotal, discount_type, discount_value, discount_amount, discount_reason,
         total, payment_method, bank_name, cashier_id, cashier_name)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
      RETURNING id
    `, [
      customer_type, member_db_id,
      member_id_text?.toUpperCase() || '',
      customer_name?.trim() || '',
      customer_phone?.trim() || '',
      subtotal, discount_type, discount_value, discount_amount, discount_reason,
      total, payment_method,
      bank_name?.trim() || '',
      req.user.id, req.user.name,
    ]);

    const txId = txResult.lastInsertId;
    for (const item of items) {
      await queryRun(
        'INSERT INTO transaction_items (transaction_id, treatment_id, treatment_name, treatment_category, price, quantity) VALUES ($1,$2,$3,$4,$5,$6)',
        [txId, item.id || null, item.name, item.category || '', item.price, item.quantity]
      );
    }

    res.status(201).json(await getTransaction(txId));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

router.delete('/:id', authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const tx = await queryOne('SELECT * FROM transactions WHERE id = $1', [id]);
    if (!tx) return res.status(404).json({ error: 'Transaksi tidak ditemukan' });

    if (tx.member_db_id) {
      await queryRun(
        'UPDATE members SET total_transactions = GREATEST(0, total_transactions - 1) WHERE id = $1',
        [tx.member_db_id]
      );
    }
    await queryRun('DELETE FROM transactions WHERE id = $1', [id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

module.exports = router;
