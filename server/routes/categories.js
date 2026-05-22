const express = require('express');
const { query, queryOne, queryRun } = require('../database');
const { authenticate, requireOwner } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, async (req, res) => {
  try {
    res.json(await query('SELECT * FROM categories ORDER BY id ASC'));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

router.post('/', authenticate, requireOwner, async (req, res) => {
  const { name } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Nama kategori wajib diisi' });
  try {
    const result = await queryRun(
      'INSERT INTO categories (name) VALUES ($1) RETURNING id',
      [name.trim()]
    );
    res.status(201).json({ id: result.lastInsertId, name: name.trim() });
  } catch (e) {
    if (e.code === '23505') return res.status(400).json({ error: 'Kategori sudah ada' });
    console.error(e);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

router.delete('/:id', authenticate, requireOwner, async (req, res) => {
  try {
    const { id } = req.params;
    if (!await queryOne('SELECT id FROM categories WHERE id = $1', [id]))
      return res.status(404).json({ error: 'Kategori tidak ditemukan' });
    await queryRun('DELETE FROM categories WHERE id = $1', [id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

module.exports = router;
