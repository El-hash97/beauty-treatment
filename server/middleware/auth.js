const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'sks-beauty-jwt-secret-2024';

function authenticate(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Akses tidak diizinkan' });
  }
  try {
    req.user = jwt.verify(auth.slice(7), JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Token tidak valid atau sudah kadaluarsa' });
  }
}

function requireOwner(req, res, next) {
  if (req.user?.role !== 'owner') {
    return res.status(403).json({ error: 'Hanya owner yang dapat mengakses fitur ini' });
  }
  next();
}

module.exports = { authenticate, requireOwner, JWT_SECRET };
