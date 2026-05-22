const express = require('express');
const { query, queryOne, queryRun } = require('../database');
const { authenticate, requireOwner } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, async (req, res) => {
  try {
    res.json(await query('SELECT * FROM discount_presets ORDER BY id ASC'));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

router.post('/', authenticate, requireOwner, async (req, res) => {
  const { name, type, value, description } = req.body;
  if (!name?.trim() || !type || value === undefined)
    return res.status(400).json({ error: 'Nama, tipe, dan nilai wajib diisi' });
  if (!['percentage', 'fixed'].includes(type))
    return res.status(400).json({ error: 'Tipe tidak valid' });
  if (type === 'percentage' && (value < 1 || value > 100))
    return res.status(400).json({ error: 'Persentase harus antara 1-100' });

  try {
    const result = await queryRun(
      'INSERT INTO discount_presets (name, type, value, description) VALUES ($1, $2, $3, $4) RETURNING id',
      [name.trim(), type, Number(value), description?.trim() || '']
    );
    res.status(201).json({ id: result.lastInsertId, name: name.trim(), type, value: Number(value), description });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

router.put('/:id', authenticate, requireOwner, async (req, res) => {
  const { id } = req.params;
  const { name, type, value, description } = req.body;

  try {
    const d = await queryOne('SELECT * FROM discount_presets WHERE id = $1', [id]);
    if (!d) return res.status(404).json({ error: 'Diskon preset tidak ditemukan' });

    await queryRun(
      'UPDATE discount_presets SET name=$1, type=$2, value=$3, description=$4 WHERE id=$5',
      [
        name?.trim() || d.name,
        type || d.type,
        value !== undefined ? Number(value) : d.value,
        description?.trim() ?? d.description,
        id,
      ]
    );
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

router.delete('/:id', authenticate, requireOwner, async (req, res) => {
  try {
    const { id } = req.params;
    if (!await queryOne('SELECT id FROM discount_presets WHERE id = $1', [id]))
      return res.status(404).json({ error: 'Diskon preset tidak ditemukan' });
    await queryRun('DELETE FROM discount_presets WHERE id = $1', [id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

module.exports = router;
