const express = require('express');
const { prepare } = require('../database');
const { authenticate, requireOwner } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, (req, res) => {
  res.json(prepare('SELECT * FROM categories ORDER BY id ASC').all());
});

router.post('/', authenticate, requireOwner, (req, res) => {
  const { name } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Nama kategori wajib diisi' });
  try {
    const result = prepare('INSERT INTO categories (name) VALUES (?)').run(name.trim());
    res.status(201).json({ id: result.lastInsertRowid, name: name.trim() });
  } catch (e) {
    if (e.message.includes('UNIQUE'))
      return res.status(400).json({ error: 'Kategori sudah ada' });
    throw e;
  }
});

router.delete('/:id', authenticate, requireOwner, (req, res) => {
  const { id } = req.params;
  if (!prepare('SELECT id FROM categories WHERE id = ?').get(id))
    return res.status(404).json({ error: 'Kategori tidak ditemukan' });
  prepare('DELETE FROM categories WHERE id = ?').run(id);
  res.json({ success: true });
});

module.exports = router;
