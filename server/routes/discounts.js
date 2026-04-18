const express = require('express');
const { prepare } = require('../database');
const { authenticate, requireOwner } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, (req, res) => {
  res.json(prepare('SELECT * FROM discount_presets ORDER BY id ASC').all());
});

router.post('/', authenticate, requireOwner, (req, res) => {
  const { name, type, value, description } = req.body;
  if (!name?.trim() || !type || value === undefined)
    return res.status(400).json({ error: 'Nama, tipe, dan nilai wajib diisi' });
  if (!['percentage', 'fixed'].includes(type))
    return res.status(400).json({ error: 'Tipe tidak valid' });
  if (type === 'percentage' && (value < 1 || value > 100))
    return res.status(400).json({ error: 'Persentase harus antara 1-100' });

  const result = prepare(
    'INSERT INTO discount_presets (name, type, value, description) VALUES (?, ?, ?, ?)'
  ).run(name.trim(), type, Number(value), description?.trim() || '');

  res.status(201).json({ id: result.lastInsertRowid, name: name.trim(), type, value: Number(value), description });
});

router.put('/:id', authenticate, requireOwner, (req, res) => {
  const { id } = req.params;
  const { name, type, value, description } = req.body;

  const d = prepare('SELECT * FROM discount_presets WHERE id = ?').get(id);
  if (!d) return res.status(404).json({ error: 'Diskon preset tidak ditemukan' });

  prepare('UPDATE discount_presets SET name=?, type=?, value=?, description=? WHERE id=?')
    .run(name?.trim() || d.name, type || d.type, value !== undefined ? Number(value) : d.value, description?.trim() ?? d.description, id);
  res.json({ success: true });
});

router.delete('/:id', authenticate, requireOwner, (req, res) => {
  const { id } = req.params;
  if (!prepare('SELECT id FROM discount_presets WHERE id = ?').get(id))
    return res.status(404).json({ error: 'Diskon preset tidak ditemukan' });
  prepare('DELETE FROM discount_presets WHERE id = ?').run(id);
  res.json({ success: true });
});

module.exports = router;
