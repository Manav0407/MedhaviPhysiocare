const User = require('../models/User');
const Appointment = require('../models/Appointment');
const TreatmentNote = require('../models/TreatmentNote');
const { normalizePhone } = require('../utils/phoneAuth');

// @desc  Get all patients (admin)
// @route GET /api/patients
const getAllPatients = async (req, res, next) => {
  try {
    const patients = await User.find({ role: 'patient' }).select('-password').sort({ createdAt: -1 });
    res.json(patients);
  } catch (error) {
    next(error);
  }
};

// @desc  Get single patient with full history (admin)
// @route GET /api/patients/:id
const getPatientById = async (req, res, next) => {
  try {
    const patient = await User.findById(req.params.id).select('-password');
    if (!patient || patient.role !== 'patient')
      return res.status(404).json({ message: 'Patient not found' });

    const appointments = await Appointment.find({ patient: req.params.id })
      .sort({ date: -1 })
      .populate('slot');

    const notes = await TreatmentNote.find({ patient: req.params.id })
      .sort({ createdAt: -1 })
      .populate('appointment', 'date startTime endTime actualSessionStartedAt actualSessionEndedAt completedAt');

    res.json({ patient, appointments, notes });
  } catch (error) {
    next(error);
  }
};

// @desc  Update patient info (admin)
// @route PUT /api/patients/:id
const updatePatient = async (req, res, next) => {
  try {
    const { name, phone, email, occupation, dateOfBirth, gender, address, medicalHistory, isActive } = req.body;
    const patient = await User.findById(req.params.id);
    if (!patient || patient.role !== 'patient')
      return res.status(404).json({ message: 'Patient not found' });

    if (name !== undefined) {
      if (typeof name !== 'string') return res.status(400).json({ message: 'Name must be text' });
      if (!name.trim()) return res.status(400).json({ message: 'Name is required' });
      patient.name = name.trim();
    }
    if (phone !== undefined) {
      if (typeof phone !== 'string')
        return res.status(400).json({ message: 'phone must be text' });
      const trimmedPhone = phone.trim();
      if (patient.phoneVerified && normalizePhone(trimmedPhone) !== patient.phone) {
        return res.status(400).json({
          message: 'A verified login phone cannot be changed without OTP verification',
        });
      }
      patient.phone = patient.phoneVerified ? patient.phone : trimmedPhone;
    }
    if (email !== undefined) {
      if (typeof email !== 'string')
        return res.status(400).json({ message: 'Email must be text' });
      const normalizedEmail = email.trim().toLowerCase();
      if (normalizedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail))
        return res.status(400).json({ message: 'A valid email is required' });
      if (normalizedEmail && normalizedEmail !== patient.email) {
        const existing = await User.findOne({
          _id: { $ne: patient._id },
          $or: [{ email: normalizedEmail }, { secondaryAdminEmail: normalizedEmail }],
        });
        if (existing) return res.status(409).json({ message: 'Email is already in use' });
      }
      patient.email = normalizedEmail || undefined;
    }
    for (const [field, value] of Object.entries({ occupation, address, medicalHistory })) {
      if (value === undefined) continue;
      if (typeof value !== 'string')
        return res.status(400).json({ message: `${field} must be text` });
      patient[field] = value.trim();
    }
    if (dateOfBirth !== undefined) {
      if (typeof dateOfBirth !== 'string')
        return res.status(400).json({ message: 'Date of birth must be text' });
      if (dateOfBirth) {
        const birthDate = new Date(dateOfBirth);
        if (Number.isNaN(birthDate.getTime()) || birthDate > new Date())
          return res.status(400).json({ message: 'Date of birth must be a valid past date' });
      }
      patient.dateOfBirth = dateOfBirth || undefined;
    }
    if (gender !== undefined) {
      if (typeof gender !== 'string')
        return res.status(400).json({ message: 'Gender must be text' });
      if (gender && !['male', 'female', 'other'].includes(gender))
        return res.status(400).json({ message: 'Gender must be male, female, or other' });
      patient.gender = gender || undefined;
    }
    if (typeof isActive === 'boolean') patient.isActive = isActive;

    const updated = await patient.save();
    res.json({
      _id: updated._id,
      name: updated.name,
      email: updated.email,
      phone: updated.phone,
      dateOfBirth: updated.dateOfBirth,
      gender: updated.gender,
      occupation: updated.occupation,
      address: updated.address,
      medicalHistory: updated.medicalHistory,
      isActive: updated.isActive,
    });
  } catch (error) {
    if (
      error?.code === 11000 &&
      (error.keyPattern?.email || error.keyPattern?.secondaryAdminEmail)
    )
      return res.status(409).json({ message: 'Email is already in use' });
    next(error);
  }
};

module.exports = { getAllPatients, getPatientById, updatePatient };
