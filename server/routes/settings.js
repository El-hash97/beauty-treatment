const express = require('express');
const { prepare } = require('../database');
const { authenticate, requireOwner } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, (req, res) => {
  const info = prepare('SELECT * FROM store_info WHERE id = 1').get();
  res.json(info || {});
});

router.put('/', authenticate, requireOwner, (req, res) => {
  const { name, phone, address, instagram } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Nama toko wajib diisi' });

  const exists = prepare('SELECT id FROM store_info WHERE id = 1').get();
  if (exists) {
    prepare('UPDATE store_info SET name=?, phone=?, address=?, instagram=?, updated_at=CURRENT_TIMESTAMP WHERE id=1')
      .run(name.trim(), phone?.trim() || '', address?.trim() || '', instagram?.trim() || '');
  } else {
    prepare('INSERT INTO store_info (id, name, phone, address, instagram) VALUES (1,?,?,?,?)')
      .run(name.trim(), phone?.trim() || '', address?.trim() || '', instagram?.trim() || '');
  }
  res.json({ success: true });
});

module.exports = router;
