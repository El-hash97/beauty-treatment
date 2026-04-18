const express = require('express');
const bcrypt = require('bcryptjs');
const { prepare } = require('../database');
const { authenticate, requireOwner } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, requireOwner, (req, res) => {
  const users = prepare(
    'SELECT id, username, name, role, created_at FROM users ORDER BY id ASC'
  ).all();
  res.json(users);
});

router.post('/', authenticate, requireOwner, (req, res) => {
  const { username, password, name, role } = req.body;
  if (!username || !password || !name || !role)
    return res.status(400).json({ error: 'Semua field wajib diisi' });
  if (!['owner', 'kasir'].includes(role))
    return res.status(400).json({ error: 'Role tidak valid' });

  try {
    const hash = bcrypt.hashSync(password, 10);
    const result = prepare(
      'INSERT INTO users (username, password, name, role) VALUES (?, ?, ?, ?)'
    ).run(username.trim().toLowerCase(), hash, name.trim(), role);
    res.status(201).json({ id: result.lastInsertRowid, username, name, role });
  } catch (e) {
    if (e.message.includes('UNIQUE'))
      return res.status(400).json({ error: 'Username sudah digunakan' });
    throw e;
  }
});

router.put('/:id', authenticate, requireOwner, (req, res) => {
  const { id } = req.params;
  const { username, password, name, role } = req.body;

  const user = prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!user) return res.status(404).json({ error: 'User tidak ditemukan' });

  const newUsername = (username || user.username).trim().toLowerCase();
  const newName = (name || user.name).trim();
  const newRole = role || user.role;

  try {
    if (password) {
      const hash = bcrypt.hashSync(password, 10);
      prepare('UPDATE users SET username=?, password=?, name=?, role=? WHERE id=?')
        .run(newUsername, hash, newName, newRole, id);
    } else {
      prepare('UPDATE users SET username=?, name=?, role=? WHERE id=?')
        .run(newUsername, newName, newRole, id);
    }
    res.json({ success: true });
  } catch (e) {
    if (e.message.includes('UNIQUE'))
      return res.status(400).json({ error: 'Username sudah digunakan' });
    throw e;
  }
});

router.delete('/:id', authenticate, requireOwner, (req, res) => {
  const { id } = req.params;
  const user = prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!user) return res.status(404).json({ error: 'User tidak ditemukan' });
  if (user.username === 'christy')
    return res.status(400).json({ error: 'Akun default tidak dapat dihapus' });

  prepare('DELETE FROM users WHERE id = ?').run(id);
  res.json({ success: true });
});

module.exports = router;
