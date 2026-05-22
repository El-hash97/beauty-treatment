const express = require('express');
const { query, queryOne, queryRun } = require('../database');
const { authenticate, requireOwner } = require('../middleware/auth');

const router = express.Router();

const withCategory = `
  SELECT t.id, t.name, t.price, t.category_id, t.description, t.image_url, t.active, t.created_at, t.updated_at,
         c.name as category_name
  FROM treatments t
  LEFT JOIN categories c ON t.category_id = c.id
  WHERE t.active = 1
  ORDER BY c.name ASC, t.name ASC
`;

router.get('/', authenticate, async (req, res) => {
  try {
    res.json(await query(withCategory));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

router.post('/', authenticate, requireOwner, async (req, res) => {
  const { name, price, category_id, description, image_url } = req.body;
  if (!name?.trim() || price === undefined || price === null)
    return res.status(400).json({ error: 'Nama dan harga wajib diisi' });
  if (isNaN(Number(price)) || Number(price) < 0)
    return res.status(400).json({ error: 'Harga tidak valid' });

  try {
    const result = await queryRun(
      'INSERT INTO treatments (name, price, category_id, description, image_url) VALUES ($1, $2, $3, $4, $5) RETURNING id',
      [name.trim(), Number(price), category_id || null, description?.trim() || '', image_url || null]
    );
    const row = await queryOne(
      'SELECT t.*, c.name as category_name FROM treatments t LEFT JOIN categories c ON t.category_id = c.id WHERE t.id = $1',
      [result.lastInsertId]
    );
    res.status(201).json(row);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

router.put('/:id', authenticate, requireOwner, async (req, res) => {
  const { id } = req.params;
  const { name, price, category_id, description } = req.body;

  try {
    const t = await queryOne('SELECT * FROM treatments WHERE id = $1', [id]);
    if (!t) return res.status(404).json({ error: 'Treatment tidak ditemukan' });

    await queryRun(
      'UPDATE treatments SET name=$1, price=$2, category_id=$3, description=$4, image_url=$5, updated_at=NOW() WHERE id=$6',
      [
        name?.trim() || t.name,
        price !== undefined ? Number(price) : t.price,
        category_id !== undefined ? (category_id || null) : t.category_id,
        description?.trim() ?? t.description,
        'image_url' in req.body ? (req.body.image_url || null) : t.image_url,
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
    if (!await queryOne('SELECT id FROM treatments WHERE id = $1', [id]))
      return res.status(404).json({ error: 'Treatment tidak ditemukan' });
    await queryRun('UPDATE treatments SET active = 0 WHERE id = $1', [id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

module.exports = router;
