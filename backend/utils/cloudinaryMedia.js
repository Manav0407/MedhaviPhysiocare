const { v2: cloudinary } = require('cloudinary');

let configured = false;

const configureCloudinary = () => {
  if (configured) return;
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    const error = new Error('Media storage is not configured');
    error.statusCode = 503;
    throw error;
  }
  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
    secure: true,
  });
  configured = true;
};

const uploadCloudinaryMedia = (file, folder, resourceType) => {
  configureCloudinary();
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: resourceType,
      },
      (error, result) => {
        if (error) return reject(error);
        resolve({
          mediaType: result.resource_type,
          publicId: result.public_id,
          url: result.secure_url,
          format: result.format,
          bytes: result.bytes,
          originalName: file.originalname,
        });
      }
    );
    stream.end(file.buffer);
  });
};

const uploadExerciseMedia = file =>
  uploadCloudinaryMedia(file, 'physio-app/exercises', 'auto');

const uploadGoogleReviewImage = file =>
  uploadCloudinaryMedia(file, 'physio-app/google-reviews', 'image');

const uploadBillImage = file =>
  uploadCloudinaryMedia(file, 'physio-app/bills', 'image');

const uploadTreatmentDocument = file =>
  uploadCloudinaryMedia(file, 'physio-app/treatment-documents', 'auto');

const deleteCloudinaryMedia = async media => {
  configureCloudinary();
  await cloudinary.uploader.destroy(media.publicId, {
    resource_type: media.mediaType,
    invalidate: true,
  });
};

const deleteExerciseMedia = deleteCloudinaryMedia;

module.exports = {
  uploadExerciseMedia,
  uploadGoogleReviewImage,
  uploadBillImage,
  uploadTreatmentDocument,
  deleteCloudinaryMedia,
  deleteExerciseMedia,
};
