const express = require('express');
const bcrypt = require('bcryptjs');
const { query, queryOne, queryRun } = require('../database');
const { authenticate, requireOwner } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, requireOwner, async (req, res) => {
  try {
    res.json(await query('SELECT id, username, name, role, created_at FROM users ORDER BY id ASC'));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

router.post('/', authenticate, requireOwner, async (req, res) => {
  const { username, password, name, role } = req.body;
  if (!username || !password || !name || !role)
    return res.status(400).json({ error: 'Semua field wajib diisi' });
  if (!['owner', 'kasir'].includes(role))
    return res.status(400).json({ error: 'Role tidak valid' });

  try {
    const hash = bcrypt.hashSync(password, 10);
    const result = await queryRun(
      'INSERT INTO users (username, password, name, role) VALUES ($1, $2, $3, $4) RETURNING id',
      [username.trim().toLowerCase(), hash, name.trim(), role]
    );
    res.status(201).json({ id: result.lastInsertId, username, name, role });
  } catch (e) {
    if (e.code === '23505') return res.status(400).json({ error: 'Username sudah digunakan' });
    console.error(e);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

router.put('/:id', authenticate, requireOwner, async (req, res) => {
  const { id } = req.params;
  const { username, password, name, role } = req.body;

  try {
    const user = await queryOne('SELECT * FROM users WHERE id = $1', [id]);
    if (!user) return res.status(404).json({ error: 'User tidak ditemukan' });

    const newUsername = (username || user.username).trim().toLowerCase();
    const newName = (name || user.name).trim();
    const newRole = role || user.role;

    if (password) {
      const hash = bcrypt.hashSync(password, 10);
      await queryRun('UPDATE users SET username=$1, password=$2, name=$3, role=$4 WHERE id=$5',
        [newUsername, hash, newName, newRole, id]);
    } else {
      await queryRun('UPDATE users SET username=$1, name=$2, role=$3 WHERE id=$4',
        [newUsername, newName, newRole, id]);
    }
    res.json({ success: true });
  } catch (e) {
    if (e.code === '23505') return res.status(400).json({ error: 'Username sudah digunakan' });
    console.error(e);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

router.delete('/:id', authenticate, requireOwner, async (req, res) => {
  try {
    const { id } = req.params;
    const user = await queryOne('SELECT * FROM users WHERE id = $1', [id]);
    if (!user) return res.status(404).json({ error: 'User tidak ditemukan' });
    if (user.username === 'christy')
      return res.status(400).json({ error: 'Akun default tidak dapat dihapus' });

    await queryRun('DELETE FROM users WHERE id = $1', [id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

module.exports = router;
