const express = require('express');
const { query, queryOne, queryRun } = require('../database');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, async (req, res) => {
  try {
    const { search } = req.query;
    let sql = 'SELECT * FROM members';
    const params = [];
    if (search?.trim()) {
      sql += ' WHERE name ILIKE $1 OR member_id ILIKE $2 OR phone ILIKE $3';
      const s = `%${search.trim()}%`;
      params.push(s, s, s);
    }
    sql += ' ORDER BY created_at DESC';
    res.json(await query(sql, params));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

router.get('/:memberId', authenticate, async (req, res) => {
  try {
    const m = await queryOne('SELECT * FROM members WHERE member_id = $1', [req.params.memberId]);
    if (!m) return res.status(404).json({ error: 'Member tidak ditemukan' });
    res.json(m);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

router.post('/', authenticate, async (req, res) => {
  const { member_id, name, phone } = req.body;
  if (!member_id?.trim() || !name?.trim())
    return res.status(400).json({ error: 'ID Member dan nama wajib diisi' });

  try {
    const result = await queryRun(
      'INSERT INTO members (member_id, name, phone) VALUES ($1, $2, $3) RETURNING id',
      [member_id.trim().toUpperCase(), name.trim(), phone?.trim() || '']
    );
    res.status(201).json(await queryOne('SELECT * FROM members WHERE id = $1', [result.lastInsertId]));
  } catch (e) {
    if (e.code === '23505') return res.status(400).json({ error: 'ID Member sudah terdaftar' });
    console.error(e);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

router.put('/:id', authenticate, async (req, res) => {
  const { id } = req.params;
  const { member_id, name, phone } = req.body;

  try {
    const m = await queryOne('SELECT * FROM members WHERE id = $1', [id]);
    if (!m) return res.status(404).json({ error: 'Member tidak ditemukan' });

    await queryRun(
      'UPDATE members SET member_id=$1, name=$2, phone=$3, updated_at=NOW() WHERE id=$4',
      [
        member_id?.trim().toUpperCase() || m.member_id,
        name?.trim() || m.name,
        phone?.trim() ?? m.phone,
        id,
      ]
    );
    res.json({ success: true });
  } catch (e) {
    if (e.code === '23505') return res.status(400).json({ error: 'ID Member sudah digunakan' });
    console.error(e);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

router.delete('/:id', authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    if (!await queryOne('SELECT id FROM members WHERE id = $1', [id]))
      return res.status(404).json({ error: 'Member tidak ditemukan' });
    await queryRun('DELETE FROM members WHERE id = $1', [id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

module.exports = router;
