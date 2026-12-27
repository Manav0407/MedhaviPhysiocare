const multer = require('multer');

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 5,
    fileSize: 50 * 1024 * 1024,
  },
  fileFilter: (req, file, callback) => {
    if (ALLOWED_TYPES.has(file.mimetype)) return callback(null, true);
    const error = new Error('Only JPG, PNG, WebP, MP4, WebM, and MOV files are allowed');
    error.statusCode = 400;
    callback(error);
  },
});

const exerciseUpload = (req, res, next) => {
  upload.array('media', 5)(req, res, error => {
    if (error) error.statusCode = 400;
    next(error);
  });
};

module.exports = exerciseUpload;
