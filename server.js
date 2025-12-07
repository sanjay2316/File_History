const express = require('express');
const mongoose = require('mongoose');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const File = require('./models/File');

const app = express();
const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/file_history';

// Ensure uploads folder exists
const UPLOAD_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR);

// Multer storage config (store with unique filename)
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const safeName = file.originalname.replace(/\s+/g, '_');
    cb(null, `${uniqueSuffix}-${safeName}`);
  }
});
const upload = multer({ storage });

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve UI
app.use('/', express.static(path.join(__dirname, 'public')));
// Serve uploaded files for direct download (but we'll use a route to track)
app.use('/uploads', express.static(UPLOAD_DIR));

// ===== API =====

// Upload endpoint (single file)
app.post('/api/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const f = new File({
      originalName: req.file.originalname,
      storedName: req.file.filename,
      size: req.file.size,
      mimeType: req.file.mimetype,
      path: req.file.path,
      uploadedAt: new Date()
    });
    await f.save();
    res.json({ success: true, file: f });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Upload failed' });
  }
});

// Get list of uploaded files (history)
app.get('/api/files', async (req, res) => {
  try {
    const files = await File.find().sort({ uploadedAt: -1 }).lean();
    res.json(files);
  } catch (err) {
    res.status(500).json({ error: 'Could not fetch files' });
  }
});

// Download file by id (streams the file)
app.get('/api/files/:id/download', async (req, res) => {
  try {
    const f = await File.findById(req.params.id);
    if (!f) return res.status(404).send('File not found');
    const filePath = path.resolve(f.path);
    res.download(filePath, f.originalName);
  } catch (err) {
    res.status(500).send('Download failed');
  }
});

// Delete file by id (remove DB doc + delete file from disk)
app.delete('/api/files/:id', async (req, res) => {
  try {
    const f = await File.findById(req.params.id);
    if (!f) return res.status(404).json({ error: 'File not found' });
    // delete from disk
    fs.unlink(f.path, (err) => {
      if (err) console.warn('Could not delete file from disk:', err.message);
    });
    await f.deleteOne();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Could not delete file' });
  }
});

// ===== Start server after DB connect =====
mongoose.connect(MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => {
    console.log('Mongo connected');
    app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
  })
  .catch(err => {
    console.error('Mongo connection error:', err);
  });
