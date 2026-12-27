const TherapistProfile = require('../models/TherapistProfile');
const { uploadGoogleReviewImage, deleteCloudinaryMedia } = require('../utils/cloudinaryMedia');
const defaultServices = require('../utils/defaultServices');
const defaultWhyChooseUs = require('../utils/defaultWhyChooseUs');

const MAX_GOOGLE_REVIEW_IMAGES = 20;
const LEGACY_DEFAULT_SERVICE_TITLES = [
  'Orthopaedic Manual Therapy',
  'Dry Needling Therapy',
  'Sports & Injury Rehab',
  'Posture & Ergonomics',
];

// Helper: get-or-create the singleton profile
const getOrCreate = async () => {
  let profile = await TherapistProfile.findOne();
  if (!profile) {
    profile = await TherapistProfile.create({});
  } else if (!profile.name || profile.name.includes('Alex Clarke')) {
    // Migrate old placeholder profile to Dr. Kshipra Gupta (PT)
    profile.name = 'Dr. Kshipra Gupta (PT)';
    profile.title = 'BPT, MIAP | Certified Orthopaedic Manual & Dry Needling Therapist';
    profile.tagline = 'Care That Connects - Results That Reflect';
    profile.taglineHighlight = 'Results That Reflect';
    profile.heroSubtitle = 'Expert physiotherapy, orthopaedic manual therapy, and dry needling care in Noida by Dr. Kshipra Gupta (PT).';
    profile.specializations = ['Orthopaedic Manual Therapy', 'Dry Needling Therapy', 'BPT, MIAP Practitioner', 'Sports & Musculoskeletal Rehab'];
    profile.bio = [
      'Dr. Kshipra Gupta (PT) is a highly experienced Physiotherapist (BPT, MIAP) and founder of Medhavi Physiocare in Noida.',
      'As a Certified Orthopaedic Manual Therapist and Certified Dry Needling Therapist, her patient-centric approach focuses on evidence-based techniques to eliminate pain, restore mobility, and enhance physical wellness.',
    ];
    profile.education = [
      { year: 'Graduate', title: 'Bachelor of Physiotherapy (BPT)', org: 'Recognized Institute', icon: '🎓' },
      { year: 'Registration', title: 'MIAP Member', org: 'Indian Association of Physiotherapists', icon: '🏅' },
      { year: 'Certified', title: 'Certified Orthopaedic Manual Therapist', org: 'Orthopaedic Manual Therapy Certification', icon: '📜' },
      { year: 'Certified', title: 'Certified Dry Needling Therapist', org: 'Dry Needling Therapy Institute', icon: '📋' },
    ];
    profile.memberships = [
      { label: 'Member', value: 'Indian Association of Physiotherapists (MIAP)' },
      { label: 'Certified', value: 'Certified Orthopaedic Manual Therapist' },
      { label: 'Certified', value: 'Certified Dry Needling Therapist' },
    ];
    profile.services = defaultServices;
    profile.testimonials = [
      { name: 'Pooja S.', text: 'Dr. Kshipra Gupta provided exceptional care for my chronic back pain. Her manual therapy sessions made a remarkable difference!', rating: 5 },
      { name: 'Rahul V.', text: 'The dry needling treatment at Medhavi Physiocare worked wonders for my neck stiffness. Highly recommended!', rating: 5 },
    ];
    profile.contact = {
      address: 'A-168 LGF, Sector-41, Noida',
      phone: '+91-8448379801',
      email: 'medhaviphysiocare@gmail.com',
      instagram: 'medhaviphysiocare',
    };
    await profile.save();
  } else if (
    profile.services?.length === LEGACY_DEFAULT_SERVICE_TITLES.length &&
    profile.services.every((service, index) => service.title === LEGACY_DEFAULT_SERVICE_TITLES[index])
  ) {
    profile.services = defaultServices;
    await profile.save();
  }
  if (profile.whyChooseUs === undefined) {
    profile.whyChooseUs = defaultWhyChooseUs;
    await profile.save();
  }
  return profile;
};

// @desc  Get public therapist profile (landing page data)
// @route GET /api/therapist-profile
const getProfile = async (req, res, next) => {
  try {
    const profile = await getOrCreate();
    res.json(profile);
  } catch (error) {
    next(error);
  }
};

// @desc  Update therapist profile (admin only) - full or partial
// @route PUT /api/therapist-profile
const updateProfile = async (req, res, next) => {
  try {
    let profile = await TherapistProfile.findOne();
    if (!profile) {
      profile = await TherapistProfile.create(req.body);
    } else {
      Object.assign(profile, req.body);
      await profile.save();
    }
    res.json(profile);
  } catch (error) {
    next(error);
  }
};

// @desc  Add an education entry (admin)
// @route POST /api/therapist-profile/education
const addEducation = async (req, res, next) => {
  try {
    const profile = await getOrCreate();
    profile.education.push(req.body);
    await profile.save();
    res.json(profile.education);
  } catch (error) {
    next(error);
  }
};

// @desc  Remove an education entry (admin)
// @route DELETE /api/therapist-profile/education/:index
const removeEducation = async (req, res, next) => {
  try {
    const profile = await getOrCreate();
    profile.education.splice(Number(req.params.index), 1);
    await profile.save();
    res.json(profile.education);
  } catch (error) {
    next(error);
  }
};

// @desc  Add a service (admin)
// @route POST /api/therapist-profile/services
const addService = async (req, res, next) => {
  try {
    const profile = await getOrCreate();
    profile.services.push(req.body);
    await profile.save();
    res.json(profile.services);
  } catch (error) {
    next(error);
  }
};

// @desc  Remove a service (admin)
// @route DELETE /api/therapist-profile/services/:index
const removeService = async (req, res, next) => {
  try {
    const profile = await getOrCreate();
    profile.services.splice(Number(req.params.index), 1);
    await profile.save();
    res.json(profile.services);
  } catch (error) {
    next(error);
  }
};

// @desc  Add a testimonial (admin)
// @route POST /api/therapist-profile/testimonials
const addTestimonial = async (req, res, next) => {
  try {
    const profile = await getOrCreate();
    profile.testimonials.push(req.body);
    await profile.save();
    res.json(profile.testimonials);
  } catch (error) {
    next(error);
  }
};

// @desc  Remove a testimonial (admin)
// @route DELETE /api/therapist-profile/testimonials/:index
const removeTestimonial = async (req, res, next) => {
  try {
    const profile = await getOrCreate();
    profile.testimonials.splice(Number(req.params.index), 1);
    await profile.save();
    res.json(profile.testimonials);
  } catch (error) {
    next(error);
  }
};

// @desc Upload Google review screenshots to the public patient feedback section
// @route POST /api/therapist-profile/google-reviews/images
const uploadGoogleReviewImages = async (req, res, next) => {
  const uploadedImages = [];
  let saved = false;
  try {
    if (!req.files?.length)
      return res.status(400).json({ message: 'Select at least one review image to upload.' });

    const profile = await getOrCreate();
    const currentCount = profile.googleReviewImages?.length || 0;
    if (currentCount + req.files.length > MAX_GOOGLE_REVIEW_IMAGES)
      return res.status(400).json({
        message: `You can display up to ${MAX_GOOGLE_REVIEW_IMAGES} review images.`,
      });

    for (const file of req.files) {
      uploadedImages.push(await uploadGoogleReviewImage(file));
    }

    profile.googleReviewImages.push(...uploadedImages);
    await profile.save();
    saved = true;
    res.status(201).json(profile.googleReviewImages);
  } catch (error) {
    if (!saved) {
      const cleanupResults = await Promise.allSettled(uploadedImages.map(deleteCloudinaryMedia));
      cleanupResults.forEach((result, index) => {
        if (result.status === 'rejected') {
          req.log?.error(
            { err: result.reason, publicId: uploadedImages[index].publicId },
            'Failed to clean up an unsuccessful Google review image upload'
          );
        }
      });
    }
    next(error);
  }
};

// @desc Remove a Google review screenshot from the public patient feedback section
// @route DELETE /api/therapist-profile/google-reviews/images/:index
const removeGoogleReviewImage = async (req, res, next) => {
  try {
    const index = Number(req.params.index);
    if (!Number.isInteger(index) || index < 0)
      return res.status(400).json({ message: 'Invalid review image index.' });

    const profile = await getOrCreate();
    const reviewImages = profile.googleReviewImages || [];
    if (index >= reviewImages.length)
      return res.status(404).json({ message: 'Review image not found.' });

    const [removedImage] = reviewImages.splice(index, 1);
    profile.googleReviewImages = reviewImages;
    await profile.save();

    try {
      await deleteCloudinaryMedia(removedImage);
    } catch (error) {
      req.log?.error(
        { err: error, publicId: removedImage.publicId },
        'Review image was removed from the landing page but could not be deleted from Cloudinary'
      );
      return res.status(202).json({
        images: profile.googleReviewImages,
        warning: 'The image was removed from the page, but its Cloudinary file could not be deleted.',
      });
    }

    res.json(profile.googleReviewImages);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProfile, updateProfile,
  addEducation, removeEducation,
  addService, removeService,
  addTestimonial, removeTestimonial,
  uploadGoogleReviewImages, removeGoogleReviewImage,
};
