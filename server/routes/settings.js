const express = require('express');
const { queryOne, queryRun } = require('../database');
const { authenticate, requireOwner } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, async (req, res) => {
  try {
    res.json(await queryOne('SELECT * FROM store_info WHERE id = 1') || {});
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

router.put('/', authenticate, requireOwner, async (req, res) => {
  const { name, phone, address, instagram } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Nama toko wajib diisi' });

  try {
    const exists = await queryOne('SELECT id FROM store_info WHERE id = 1');
    if (exists) {
      await queryRun(
        'UPDATE store_info SET name=$1, phone=$2, address=$3, instagram=$4, updated_at=NOW() WHERE id=1',
        [name.trim(), phone?.trim() || '', address?.trim() || '', instagram?.trim() || '']
      );
    } else {
      await queryRun(
        'INSERT INTO store_info (id, name, phone, address, instagram) VALUES (1, $1, $2, $3, $4)',
        [name.trim(), phone?.trim() || '', address?.trim() || '', instagram?.trim() || '']
      );
    }
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

module.exports = router;
