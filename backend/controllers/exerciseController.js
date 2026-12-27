const mongoose = require('mongoose');
const Exercise = require('../models/Exercise');
const ExerciseAccess = require('../models/ExerciseAccess');
const User = require('../models/User');
const { uploadExerciseMedia, deleteExerciseMedia } = require('../utils/cloudinaryMedia');

const validateMediaLimits = media => {
  const imageCount = media.filter(item => item.mediaType === 'image' || item.mimetype?.startsWith('image/')).length;
  const videoCount = media.filter(item => item.mediaType === 'video' || item.mimetype?.startsWith('video/')).length;
  if (imageCount > 10) return 'An exercise can have no more than 10 images';
  if (videoCount > 5) return 'An exercise can have no more than 5 videos';
  return null;
};

const validateExerciseFields = (title, description) => {
  if (typeof title !== 'string' || !title.trim())
    return 'Exercise title is required';
  if (title.trim().length > 150)
    return 'Exercise title cannot exceed 150 characters';
  if (typeof description !== 'string' || !description.trim())
    return 'Exercise description is required';
  if (description.trim().length > 5000)
    return 'Exercise description cannot exceed 5000 characters';
  return null;
};

// @desc Create an exercise with Cloudinary media
// @route POST /api/exercises
const createExercise = async (req, res, next) => {
  const uploadedMedia = [];
  try {
    const validationError = validateExerciseFields(req.body.title, req.body.description);
    if (validationError) return res.status(400).json({ message: validationError });
    if (!req.files?.length)
      return res.status(400).json({ message: 'Upload at least one exercise photo or video' });
    const mediaLimitError = validateMediaLimits(req.files);
    if (mediaLimitError) return res.status(400).json({ message: mediaLimitError });

    for (const file of req.files) {
      uploadedMedia.push(await uploadExerciseMedia(file));
    }

    const exercise = await Exercise.create({
      title: req.body.title.trim(),
      description: req.body.description.trim(),
      media: uploadedMedia,
      createdBy: req.user._id,
    });
    res.status(201).json({ ...exercise.toObject(), allowedPatients: [] });
  } catch (error) {
    await Promise.allSettled(uploadedMedia.map(deleteExerciseMedia));
    next(error);
  }
};

// @desc Get all exercises and active patient access grants
// @route GET /api/exercises
const getAllExercises = async (req, res, next) => {
  try {
    const exercises = await Exercise.find().sort({ createdAt: -1 }).lean();
    const accessRecords = await ExerciseAccess.find({
      exercise: { $in: exercises.map(exercise => exercise._id) },
      hasAccess: true,
    })
      .populate('patient', 'name email phone isActive')
      .lean();

    const accessByExercise = new Map();
    for (const access of accessRecords) {
      if (!access.patient) continue;
      const key = String(access.exercise);
      if (!accessByExercise.has(key)) accessByExercise.set(key, []);
      accessByExercise.get(key).push(access.patient);
    }

    res.json(exercises.map(exercise => ({
      ...exercise,
      allowedPatients: accessByExercise.get(String(exercise._id)) || [],
    })));
  } catch (error) {
    next(error);
  }
};

// @desc Get exercises assigned to the authenticated patient
// @route GET /api/exercises/my
const getMyExercises = async (req, res, next) => {
  try {
    const accessRecords = await ExerciseAccess.find({
      patient: req.user._id,
      hasAccess: true,
    })
      .populate({
        path: 'exercise',
        match: { isActive: true },
        select: 'title description media createdAt updatedAt',
      })
      .sort({ grantedAt: -1 })
      .lean();

    res.json(accessRecords.filter(access => access.exercise).map(access => ({
      ...access.exercise,
      grantedAt: access.grantedAt,
    })));
  } catch (error) {
    next(error);
  }
};

// @desc Update exercise text, active state, or media
// @route PUT /api/exercises/:id
const updateExercise = async (req, res, next) => {
  const uploadedMedia = [];
  let saved = false;
  try {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(400).json({ message: 'Invalid exercise ID' });

    const exercise = await Exercise.findById(req.params.id);
    if (!exercise) return res.status(404).json({ message: 'Exercise not found' });

    const updates = {};
    if (req.body.title !== undefined) {
      const validationError = validateExerciseFields(req.body.title, req.body.description ?? exercise.description);
      if (validationError) return res.status(400).json({ message: validationError });
      updates.title = req.body.title.trim();
    }
    if (req.body.description !== undefined) {
      const validationError = validateExerciseFields(req.body.title ?? exercise.title, req.body.description);
      if (validationError) return res.status(400).json({ message: validationError });
      updates.description = req.body.description.trim();
    }
    if (req.body.isActive !== undefined) {
      if (typeof req.body.isActive !== 'boolean')
        return res.status(400).json({ message: 'isActive must be true or false' });
      updates.isActive = req.body.isActive;
    }
    if (req.body.removeMediaPublicIds !== undefined && typeof req.body.removeMediaPublicIds !== 'string')
      return res.status(400).json({ message: 'removeMediaPublicIds must be a JSON array' });

    let removeMediaPublicIds = [];
    if (req.body.removeMediaPublicIds !== undefined) {
      try {
        removeMediaPublicIds = JSON.parse(req.body.removeMediaPublicIds);
      } catch {
        return res.status(400).json({ message: 'removeMediaPublicIds must be a valid JSON array' });
      }
      if (
        !Array.isArray(removeMediaPublicIds) ||
        removeMediaPublicIds.some(publicId => typeof publicId !== 'string')
      ) {
        return res.status(400).json({ message: 'removeMediaPublicIds must be a JSON array of media IDs' });
      }
    }

    const existingPublicIds = new Set(exercise.media.map(media => media.publicId));
    if (removeMediaPublicIds.some(publicId => !existingPublicIds.has(publicId)))
      return res.status(400).json({ message: 'One or more selected media files do not belong to this exercise' });
    const uniqueRemoveIds = new Set(removeMediaPublicIds);
    if (uniqueRemoveIds.size !== removeMediaPublicIds.length)
      return res.status(400).json({ message: 'Duplicate media IDs were provided' });

    if (!Object.keys(updates).length && !req.files?.length && !removeMediaPublicIds.length)
      return res.status(400).json({ message: 'No exercise fields provided' });

    const removedMedia = exercise.media.filter(media => uniqueRemoveIds.has(media.publicId));
    const retainedMedia = exercise.media.filter(media => !uniqueRemoveIds.has(media.publicId));
    if (!retainedMedia.length && !req.files?.length)
      return res.status(400).json({ message: 'An exercise must have at least one photo or video' });
    const mediaLimitError = validateMediaLimits([...retainedMedia, ...(req.files || [])]);
    if (mediaLimitError) return res.status(400).json({ message: mediaLimitError });

    for (const file of req.files || []) {
      uploadedMedia.push(await uploadExerciseMedia(file));
    }

    const updatedMedia = [...retainedMedia, ...uploadedMedia];

    Object.assign(exercise, updates, { media: updatedMedia });
    await exercise.save();
    saved = true;

    const cleanupResults = await Promise.allSettled(removedMedia.map(deleteExerciseMedia));
    const cleanupFailed = cleanupResults.some(result => result.status === 'rejected');
    res.json({
      exercise,
      ...(cleanupFailed
        ? { warning: 'Exercise updated, but one or more removed files could not be deleted from media storage.' }
        : {}),
    });
  } catch (error) {
    if (!saved) await Promise.allSettled(uploadedMedia.map(deleteExerciseMedia));
    next(error);
  }
};

// @desc Grant or revoke one patient's access to an exercise
// @route PUT /api/exercises/:id/access/:patientId
const setExerciseAccess = async (req, res, next) => {
  try {
    const { id, patientId } = req.params;
    const { hasAccess } = req.body;
    if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(patientId))
      return res.status(400).json({ message: 'Invalid exercise or patient ID' });
    if (typeof hasAccess !== 'boolean')
      return res.status(400).json({ message: 'hasAccess must be true or false' });

    const [exercise, patient] = await Promise.all([
      Exercise.findById(id).select('_id'),
      User.findOne({ _id: patientId, role: 'patient' }).select('_id name email phone isActive'),
    ]);
    if (!exercise) return res.status(404).json({ message: 'Exercise not found' });
    if (!patient) return res.status(404).json({ message: 'Patient not found' });
    if (hasAccess && !patient.isActive)
      return res.status(400).json({ message: 'Cannot grant access to an inactive patient' });

    const now = new Date();
    const access = await ExerciseAccess.findOneAndUpdate(
      { exercise: id, patient: patientId },
      {
        $set: {
          hasAccess,
          grantedBy: req.user._id,
          ...(hasAccess
            ? { grantedAt: now, revokedAt: null }
            : { revokedAt: now }),
        },
      },
      { upsert: true, new: true, runValidators: true }
    );

    res.json({ access, patient });
  } catch (error) {
    next(error);
  }
};

// @desc Delete an exercise, its access grants, and Cloudinary media
// @route DELETE /api/exercises/:id
const deleteExercise = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(400).json({ message: 'Invalid exercise ID' });

    const exercise = await Exercise.findById(req.params.id);
    if (!exercise) return res.status(404).json({ message: 'Exercise not found' });

    await Promise.all(exercise.media.map(deleteExerciseMedia));
    await Promise.all([
      ExerciseAccess.deleteMany({ exercise: exercise._id }),
      exercise.deleteOne(),
    ]);
    res.json({ message: 'Exercise deleted' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createExercise,
  getAllExercises,
  getMyExercises,
  updateExercise,
  setExerciseAccess,
  deleteExercise,
};
