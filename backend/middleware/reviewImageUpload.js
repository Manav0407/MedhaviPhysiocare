const multer = require('multer');

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 5,
    fileSize: 10 * 1024 * 1024,
  },
  fileFilter: (req, file, callback) => {
    if (ALLOWED_IMAGE_TYPES.has(file.mimetype)) return callback(null, true);
    const error = new Error('Only JPG, PNG, and WebP review images are allowed');
    error.statusCode = 400;
    callback(error);
  },
});

const reviewImageUpload = (req, res, next) => {
  upload.array('images', 5)(req, res, error => {
    if (error) error.statusCode = 400;
    next(error);
  });
};

module.exports = reviewImageUpload;
