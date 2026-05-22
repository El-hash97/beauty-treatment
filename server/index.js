const express = require('express');
const path = require('path');
const cors = require('cors');
const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const { ensureDb } = require('./database');
const { authenticate } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 3000;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const storage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'kasir-sks',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp', 'gif'],
    resource_type: 'image',
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (/^image\/(jpeg|jpg|png|webp|gif)$/.test(file.mimetype)) cb(null, true);
    else cb(new Error('Hanya file gambar (JPG/PNG/WebP) yang diizinkan'));
  },
});

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// Ensure database is initialized before handling requests
app.use((req, res, next) => {
  ensureDb().then(() => next()).catch(err => {
    console.error('DB init error:', err);
    res.status(503).json({ error: 'Layanan sedang tidak tersedia, coba lagi sebentar' });
  });
});

app.post('/api/upload', authenticate, upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Tidak ada file yang diupload' });
  res.json({ url: req.file.path });
});

app.use((err, req, res, _next) => {
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'Ukuran file terlalu besar (maks 5MB)' });
  if (err.message) return res.status(400).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

app.use('/api/auth',         require('./routes/auth'));
app.use('/api/users',        require('./routes/users'));
app.use('/api/categories',   require('./routes/categories'));
app.use('/api/treatments',   require('./routes/treatments'));
app.use('/api/members',      require('./routes/members'));
app.use('/api/transactions', require('./routes/transactions'));
app.use('/api/discounts',    require('./routes/discounts'));
app.use('/api/settings',     require('./routes/settings'));

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

if (require.main === module) {
  ensureDb().then(() => {
    app.listen(PORT, () => {
      console.log(`\n  SKS Beauty Treatment POS`);
      console.log(`  Running → http://localhost:${PORT}`);
      console.log(`  Login   → christy / 6969\n`);
    });
  }).catch(err => {
    console.error('Failed to start:', err);
    process.exit(1);
  });
}

module.exports = app;
