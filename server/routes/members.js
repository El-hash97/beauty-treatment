const express = require('express');
const { prepare } = require('../database');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, (req, res) => {
  const { search } = req.query;
  let query = 'SELECT * FROM members';
  const params = [];
  if (search?.trim()) {
    query += ' WHERE name LIKE ? OR member_id LIKE ? OR phone LIKE ?';
    const s = `%${search.trim()}%`;
    params.push(s, s, s);
  }
  query += ' ORDER BY created_at DESC';
  res.json(prepare(query).all(...params));
});

router.get('/:memberId', authenticate, (req, res) => {
  const m = prepare('SELECT * FROM members WHERE member_id = ?').get(req.params.memberId);
  if (!m) return res.status(404).json({ error: 'Member tidak ditemukan' });
  res.json(m);
});

router.post('/', authenticate, (req, res) => {
  const { member_id, name, phone } = req.body;
  if (!member_id?.trim() || !name?.trim())
    return res.status(400).json({ error: 'ID Member dan nama wajib diisi' });

  try {
    const result = prepare(
      'INSERT INTO members (member_id, name, phone) VALUES (?, ?, ?)'
    ).run(member_id.trim().toUpperCase(), name.trim(), phone?.trim() || '');
    res.status(201).json(prepare('SELECT * FROM members WHERE id = ?').get(result.lastInsertRowid));
  } catch (e) {
    if (e.message.includes('UNIQUE'))
      return res.status(400).json({ error: 'ID Member sudah terdaftar' });
    throw e;
  }
});

router.put('/:id', authenticate, (req, res) => {
  const { id } = req.params;
  const { member_id, name, phone } = req.body;

  const m = prepare('SELECT * FROM members WHERE id = ?').get(id);
  if (!m) return res.status(404).json({ error: 'Member tidak ditemukan' });

  try {
    prepare(`
      UPDATE members SET member_id=?, name=?, phone=?, updated_at=CURRENT_TIMESTAMP WHERE id=?
    `).run(
      member_id?.trim().toUpperCase() || m.member_id,
      name?.trim() || m.name,
      phone?.trim() ?? m.phone,
      id
    );
    res.json({ success: true });
  } catch (e) {
    if (e.message.includes('UNIQUE'))
      return res.status(400).json({ error: 'ID Member sudah digunakan' });
    throw e;
  }
});

router.delete('/:id', authenticate, (req, res) => {
  const { id } = req.params;
  if (!prepare('SELECT id FROM members WHERE id = ?').get(id))
    return res.status(404).json({ error: 'Member tidak ditemukan' });
  prepare('DELETE FROM members WHERE id = ?').run(id);
  res.json({ success: true });
});

module.exports = router;
