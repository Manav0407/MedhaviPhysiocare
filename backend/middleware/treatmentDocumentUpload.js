const multer = require('multer');

const ALLOWED_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { files: 2, fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, callback) => {
    if (ALLOWED_TYPES.has(file.mimetype)) return callback(null, true);
    const error = new Error('POT and re-assessment sheets must be PDF, JPG, or PNG');
    error.statusCode = 400;
    callback(error);
  },
});

const treatmentDocumentUpload = (req, res, next) => {
  upload.fields([
    { name: 'potSheet', maxCount: 1 },
    { name: 'reassessmentSheet', maxCount: 1 },
  ])(req, res, error => {
    if (error) error.statusCode = 400;
    next(error);
  });
};

module.exports = treatmentDocumentUpload;
