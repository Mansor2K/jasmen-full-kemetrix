const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const uploadsRoot = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.join(process.cwd(), 'uploads');

/** Convert a stored public path (uploads/...) to an absolute disk path */
const resolveUploadPath = (storedPath) => {
  if (!storedPath) return null;
  const normalized = String(storedPath).replace(/\\/g, '/');

  // Legacy absolute / Windows paths
  if (path.isAbsolute(storedPath) || /^[A-Za-z]:[\\/]/.test(storedPath)) {
    return storedPath;
  }

  const relative = normalized.replace(/^\/?uploads\//, '');
  return path.join(uploadsRoot, relative);
};

const upload = ({ folder }) => {
  const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      const destination = path.join(uploadsRoot, folder, file.fieldname);
      fs.mkdirSync(destination, { recursive: true });
      cb(null, destination);
    },
    filename: (req, file, cb) => {
      const uniqueId = crypto.randomBytes(16).toString('hex');
      const name = `${uniqueId}-${file.originalname}`;
      // URL-safe relative path used by the frontend: `${baseURL}${publicPath}`
      file.publicPath = `uploads/${folder}/${file.fieldname}/${name}`;
      cb(null, name);
    },
  });

  const multerupload = multer({
    storage,
    fileFilter: (req, file, cb) => {
      if (file.mimetype.startsWith('image/')) {
        cb(null, true);
      } else {
        cb(new Error('Only image files are allowed!'), false);
      }
    },
    limits: {
      fileSize: 5 * 1024 * 1024,
    },
  });
  return multerupload;
};

module.exports = { upload, uploadsRoot, resolveUploadPath };
