const mongoose = require('mongoose');
const TreatmentNote = require('../models/TreatmentNote');
const Appointment = require('../models/Appointment');
const { uploadTreatmentDocument, deleteCloudinaryMedia } = require('../utils/cloudinaryMedia');

// @desc  Add treatment note to an appointment (admin)
// @route POST /api/notes
const addNote = async (req, res, next) => {
  let session;
  const uploadedDocuments = [];
  let noteSaved = false;

  try {
    const { appointmentId, sessionNotes } = req.body;
    const noteFields = { sessionNotes };

    if (!mongoose.isValidObjectId(appointmentId))
      return res.status(400).json({ message: 'A valid appointment is required' });
    if (Object.values(noteFields).some(value => value !== undefined && typeof value !== 'string'))
      return res.status(400).json({ message: 'Treatment note fields must be text' });

    const sanitizedNoteFields = Object.fromEntries(
      Object.entries(noteFields).map(([field, value]) => [field, value?.trim() || ''])
    );
    if (!sanitizedNoteFields.sessionNotes)
      return res.status(400).json({ message: 'Enter session notes' });

    if (req.files?.potSheet?.[0])
      uploadedDocuments.push(['potSheet', await uploadTreatmentDocument(req.files.potSheet[0])]);
    if (req.files?.reassessmentSheet?.[0])
      uploadedDocuments.push(['reassessmentSheet', await uploadTreatmentDocument(req.files.reassessmentSheet[0])]);

    session = await mongoose.startSession();
    let note;

    await session.withTransaction(async () => {
      const appointment = await Appointment.findById(appointmentId).session(session);
      if (!appointment) {
        const error = new Error('Appointment not found');
        error.statusCode = 404;
        throw error;
      }
      if (!['confirmed', 'completed'].includes(appointment.status)) {
        const error = new Error('Only confirmed appointments can be completed');
        error.statusCode = 400;
        throw error;
      }
      if (appointment.status === 'confirmed' && !appointment.actualSessionEndedAt) {
        const error = new Error('End the treatment session before completing the appointment');
        error.statusCode = 400;
        throw error;
      }

      const existingNote = await TreatmentNote.findOne({ appointment: appointmentId }).session(session);
      if (existingNote) {
        const error = new Error('Treatment notes already exist for this appointment');
        error.statusCode = 409;
        throw error;
      }

      [note] = await TreatmentNote.create([{
        patient: appointment.patient,
        appointment: appointmentId,
        admin: req.user._id,
        ...sanitizedNoteFields,
        potSheet: uploadedDocuments.find(([field]) => field === 'potSheet')?.[1] || null,
        reassessmentSheet: uploadedDocuments.find(([field]) => field === 'reassessmentSheet')?.[1] || null,
      }], { session });

      appointment.status = 'completed';
      appointment.completedAt = new Date();
      await appointment.save({ session });
    });

    noteSaved = true;
    res.status(201).json(note);
  } catch (error) {
    if (!noteSaved)
      await Promise.allSettled(uploadedDocuments.map(([, document]) => deleteCloudinaryMedia(document)));
    if (error.code === 11000) {
      error.statusCode = 409;
      error.message = 'Treatment notes already exist for this appointment';
    }
    next(error);
  } finally {
    if (session) await session.endSession();
  }
};

// @desc  Get all notes for a patient (admin)
// @route GET /api/notes/patient/:patientId
const getNotesByPatient = async (req, res, next) => {
  try {
    const notes = await TreatmentNote.find({ patient: req.params.patientId })
      .sort({ createdAt: -1 })
      .populate('appointment', 'date startTime endTime actualSessionStartedAt actualSessionEndedAt completedAt');
    res.json(notes);
  } catch (error) {
    next(error);
  }
};

// @desc  Get note for a specific appointment
// @route GET /api/notes/appointment/:appointmentId
const getNoteByAppointment = async (req, res, next) => {
  try {
    const note = await TreatmentNote.findOne({ appointment: req.params.appointmentId })
      .populate('appointment', 'date startTime endTime reason actualSessionStartedAt actualSessionEndedAt completedAt');
    if (!note) return res.json(null);

    if (req.user.role !== 'admin' && String(note.patient) !== String(req.user._id))
      return res.status(403).json({ message: 'Not authorized to view this treatment note' });

    if (req.user.role !== 'admin') {
      const publicNote = note.toObject();
      delete publicNote.sessionNotes;
      delete publicNote.potSheet;
      delete publicNote.reassessmentSheet;
      return res.json(publicNote);
    }

    res.json(note);
  } catch (error) {
    next(error);
  }
};

// @desc  Update a note (admin)
// @route PUT /api/notes/:id
const updateNote = async (req, res, next) => {
  try {
    const editableFields = ['sessionNotes'];
    const updates = {};
    for (const field of editableFields) {
      if (req.body[field] === undefined) continue;
      if (typeof req.body[field] !== 'string')
        return res.status(400).json({ message: `${field} must be text` });
      updates[field] = req.body[field].trim();
    }

    if (!Object.keys(updates).length)
      return res.status(400).json({ message: 'No treatment note fields provided' });
    if (!updates.sessionNotes)
      return res.status(400).json({ message: 'Enter session notes' });

    const note = await TreatmentNote.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!note) return res.status(404).json({ message: 'Note not found' });
    res.json(note);
  } catch (error) {
    next(error);
  }
};

module.exports = { addNote, getNotesByPatient, getNoteByAppointment, updateNote };
