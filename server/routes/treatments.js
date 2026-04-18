const express = require('express');
const { prepare } = require('../database');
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

router.get('/', authenticate, (req, res) => {
  res.json(prepare(withCategory).all());
});

router.post('/', authenticate, requireOwner, (req, res) => {
  const { name, price, category_id, description, image_url } = req.body;
  if (!name?.trim() || price === undefined || price === null)
    return res.status(400).json({ error: 'Nama dan harga wajib diisi' });
  if (isNaN(Number(price)) || Number(price) < 0)
    return res.status(400).json({ error: 'Harga tidak valid' });

  const result = prepare(
    'INSERT INTO treatments (name, price, category_id, description, image_url) VALUES (?, ?, ?, ?, ?)'
  ).run(name.trim(), Number(price), category_id || null, description?.trim() || '', image_url || null);

  const row = prepare('SELECT t.*, c.name as category_name FROM treatments t LEFT JOIN categories c ON t.category_id = c.id WHERE t.id = ?').get(result.lastInsertRowid);
  res.status(201).json(row);
});

router.put('/:id', authenticate, requireOwner, (req, res) => {
  const { id } = req.params;
  const { name, price, category_id, description } = req.body;

  const t = prepare('SELECT * FROM treatments WHERE id = ?').get(id);
  if (!t) return res.status(404).json({ error: 'Treatment tidak ditemukan' });

  prepare(`
    UPDATE treatments SET name=?, price=?, category_id=?, description=?, image_url=?, updated_at=CURRENT_TIMESTAMP WHERE id=?
  `).run(
    name?.trim() || t.name,
    price !== undefined ? Number(price) : t.price,
    category_id !== undefined ? (category_id || null) : t.category_id,
    description?.trim() ?? t.description,
    'image_url' in req.body ? (req.body.image_url || null) : t.image_url,
    id
  );
  res.json({ success: true });
});

router.delete('/:id', authenticate, requireOwner, (req, res) => {
  const { id } = req.params;
  if (!prepare('SELECT id FROM treatments WHERE id = ?').get(id))
    return res.status(404).json({ error: 'Treatment tidak ditemukan' });
  prepare('UPDATE treatments SET active = 0 WHERE id = ?').run(id);
  res.json({ success: true });
});

module.exports = router;
