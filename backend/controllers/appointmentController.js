const mongoose = require('mongoose');
const Appointment = require('../models/Appointment');
const Slot = require('../models/Slot');
const { isValidAppointmentSlotRange } = require('../utils/appointmentSlotSchedule');
const {
  isPastClinicTime,
  isClinicTimePast,
  clinicDateTimeKey,
  timeToMinutes,
} = require('../utils/clinicTime');

const SIGNIFICANT_DURATION_DIFFERENCE_MINUTES = 5;

const dateTimeKeyToMinutes = key => {
  const [, time] = String(key).split('T');
  return timeToMinutes(time);
};

const startWarnings = appointment => {
  const nowMinutes = dateTimeKeyToMinutes(clinicDateTimeKey(new Date()));
  const scheduledStart = timeToMinutes(appointment.startTime);
  const scheduledEnd = timeToMinutes(appointment.endTime);
  if (nowMinutes < scheduledStart || nowMinutes > scheduledEnd) {
    return ['Session start is outside the scheduled slot'];
  }
  return [];
};

const endWarnings = appointment => {
  const warnings = [];
  const endedAt = new Date();
  const endedKey = clinicDateTimeKey(endedAt);
  const endedMinutes = dateTimeKeyToMinutes(endedKey);
  const scheduledEnd = timeToMinutes(appointment.endTime);
  if (endedMinutes > scheduledEnd)
    warnings.push('Session end is after the scheduled end time');

  const startedAt = appointment.actualSessionStartedAt;
  if (startedAt) {
    const durationMinutes = Math.max(0, Math.round((endedAt - startedAt) / 60000));
    const scheduledDuration = timeToMinutes(appointment.endTime) - timeToMinutes(appointment.startTime);
    if (Math.abs(durationMinutes - scheduledDuration) >= SIGNIFICANT_DURATION_DIFFERENCE_MINUTES)
      warnings.push(`Actual duration (${durationMinutes} min) differs significantly from scheduled duration (${scheduledDuration} min)`);
  }
  return warnings;
};

const withScheduleState = appointment => {
  const value = appointment.toObject ? appointment.toObject() : { ...appointment };
  const isPastScheduled = isClinicTimePast(value.date, value.endTime);
  return {
    ...value,
    isPastScheduled,
    isUpcoming: ['pending', 'confirmed'].includes(value.status) && !isPastScheduled,
  };
};

// @desc  Book an appointment (patient)
// @route POST /api/appointments
const bookAppointment = async (req, res, next) => {
  let session;

  try {
    session = await mongoose.startSession();
    const { slotId, reason } = req.body;
    if (!mongoose.isValidObjectId(slotId))
      return res.status(400).json({ message: 'A valid slot is required' });
    if (reason !== undefined && typeof reason !== 'string')
      return res.status(400).json({ message: 'Reason must be text' });
    if (reason?.trim().length > 100)
      return res.status(400).json({ message: 'Reason cannot exceed 100 characters' });

    let appointment;
    await session.withTransaction(async () => {
      const slot = await Slot.findOneAndUpdate(
        { _id: slotId, isBooked: false, isBlocked: false },
        { $set: { isBooked: true, bookedBy: req.user._id } },
        { new: true, session }
      );

      if (!slot) {
        const existingSlot = await Slot.findById(slotId).session(session);
        const error = new Error(
          !existingSlot
            ? 'Slot not found'
            : existingSlot.isBlocked
              ? 'Slot is not available'
              : 'Slot already booked'
        );
        error.statusCode = !existingSlot ? 404 : existingSlot.isBooked ? 409 : 400;
        throw error;
      }
      if (!isValidAppointmentSlotRange(slot.startTime, slot.endTime)) {
        const error = new Error('Slot is outside the current 30-minute appointment schedule');
        error.statusCode = 400;
        throw error;
      }
      if (isPastClinicTime(slot.date, slot.startTime)) {
        const error = new Error('Past appointment slots cannot be booked');
        error.statusCode = 400;
        throw error;
      }

      [appointment] = await Appointment.create([{
        patient: req.user._id,
        slot: slotId,
        date: slot.date,
        startTime: slot.startTime,
        endTime: slot.endTime,
        reason: reason?.trim(),
      }], { session });
    });

    const populated = await appointment.populate('patient', 'name email phone');
    res.status(201).json(populated);
  } catch (error) {
    next(error);
  } finally {
    if (session) await session.endSession();
  }
};

// @desc  Get my appointments (patient)
// @route GET /api/appointments/my
const getMyAppointments = async (req, res, next) => {
  try {
    const appointments = await Appointment.find({ patient: req.user._id })
      .sort({ date: -1 })
      .populate('slot');
    res.json(appointments.map(withScheduleState));
  } catch (error) {
    next(error);
  }
};

// @desc  Get all appointments (admin)
// @route GET /api/appointments
const getAllAppointments = async (req, res, next) => {
  try {
    const { status, date } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (date) {
      const start = new Date(date);
      start.setHours(0, 0, 0, 0);
      const end = new Date(date);
      end.setHours(23, 59, 59, 999);
      filter.date = { $gte: start, $lte: end };
    }
    const appointments = await Appointment.find(filter)
      .populate('patient', 'name email phone')
      .populate('slot')
      .sort({ date: -1, startTime: -1 });
    res.json(appointments.map(withScheduleState));
  } catch (error) {
    next(error);
  }
};

// @desc  Update appointment status (admin)
// @route PUT /api/appointments/:id/status
const updateStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (status === 'completed') {
      return res.status(400).json({
        message: 'Add treatment notes to complete this appointment',
      });
    }

    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return res.status(404).json({ message: 'Appointment not found' });

    appointment.status = status;
    await appointment.save();
    res.json(withScheduleState(appointment));
  } catch (error) {
    next(error);
  }
};

// @desc Start a confirmed treatment session (admin)
// @route PUT /api/appointments/:id/start
const startSession = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(400).json({ message: 'Invalid appointment ID' });

    const existing = await Appointment.findOne({
      _id: req.params.id,
      status: 'confirmed',
      actualSessionStartedAt: null,
    });
    if (!existing) {
      const found = await Appointment.findById(req.params.id);
      if (!found) return res.status(404).json({ message: 'Appointment not found' });
      if (found.actualSessionStartedAt)
        return res.status(409).json({ message: 'Session has already started' });
      return res.status(400).json({ message: 'Only confirmed appointments can be started' });
    }

    const warnings = startWarnings(existing);
    if (warnings.length && req.body.overrideUsed !== true) {
      return res.status(409).json({
        message: 'Session timing override confirmation required',
        requiresOverride: true,
        warnings,
      });
    }

    const appointment = await Appointment.findOneAndUpdate(
      {
        _id: req.params.id,
        status: 'confirmed',
        actualSessionStartedAt: null,
      },
      { $set: { actualSessionStartedAt: new Date() } },
      { new: true, runValidators: true }
    );
    if (req.body.overrideUsed === true) {
      appointment.sessionOverrideUsed = true;
      await appointment.save();
    }

    res.json(withScheduleState(appointment));
  } catch (error) {
    next(error);
  }
};

// @desc End an active treatment session (admin)
// @route PUT /api/appointments/:id/end
const endSession = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(400).json({ message: 'Invalid appointment ID' });

    const existing = await Appointment.findOne({
      _id: req.params.id,
      status: 'confirmed',
      actualSessionStartedAt: { $ne: null },
      actualSessionEndedAt: null,
    });
    if (!existing) {
      const found = await Appointment.findById(req.params.id);
      if (!found) return res.status(404).json({ message: 'Appointment not found' });
      if (found.status !== 'confirmed')
        return res.status(400).json({ message: 'Only confirmed appointments can be ended' });
      if (!found.actualSessionStartedAt)
        return res.status(400).json({ message: 'Start the session before ending it' });
      return res.status(409).json({ message: 'Session has already ended' });
    }

    const warnings = endWarnings(existing);
    if (warnings.length && req.body.overrideUsed !== true) {
      return res.status(409).json({
        message: 'Session timing override confirmation required',
        requiresOverride: true,
        warnings,
      });
    }

    const endedAt = new Date();
    const appointment = await Appointment.findOneAndUpdate(
      {
        _id: req.params.id,
        status: 'confirmed',
        actualSessionStartedAt: { $ne: null },
        actualSessionEndedAt: null,
      },
      {
        $set: {
          actualSessionEndedAt: endedAt,
          actualSessionDurationMinutes: Math.max(
            0,
            Math.round((endedAt - existing.actualSessionStartedAt) / 60000)
          ),
        },
      },
      { new: true, runValidators: true }
    );
    if (req.body.overrideUsed === true) {
      appointment.sessionOverrideUsed = true;
      await appointment.save();
    }

    res.json(withScheduleState(appointment));
  } catch (error) {
    next(error);
  }
};

// @desc  Cancel appointment (patient or admin)
// @route PUT /api/appointments/:id/cancel
const cancelAppointment = async (req, res, next) => {
  let session;

  try {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(400).json({ message: 'Invalid appointment ID' });

    session = await mongoose.startSession();
    const { cancellationReason } = req.body;
    if (cancellationReason !== undefined && typeof cancellationReason !== 'string')
      return res.status(400).json({ message: 'Cancellation reason must be text' });
    if (cancellationReason?.trim().length > 500)
      return res.status(400).json({ message: 'Cancellation reason cannot exceed 500 characters' });
    let appointment;

    await session.withTransaction(async () => {
      appointment = await Appointment.findById(req.params.id).session(session);
      if (!appointment) {
        const error = new Error('Appointment not found');
        error.statusCode = 404;
        throw error;
      }

      if (appointment.status === 'completed') {
        const error = new Error('Cannot cancel a completed appointment');
        error.statusCode = 400;
        throw error;
      }
      if (appointment.status === 'cancelled') {
        const error = new Error('Appointment is already cancelled');
        error.statusCode = 409;
        throw error;
      }
      if (appointment.actualSessionStartedAt) {
        const error = new Error('Cannot cancel an appointment after the session has started');
        error.statusCode = 409;
        throw error;
      }
      if (req.user.role === 'patient' && isPastClinicTime(appointment.date, appointment.startTime)) {
        const error = new Error('Past appointments cannot be cancelled online');
        error.statusCode = 400;
        throw error;
      }

      if (
        req.user.role !== 'admin' &&
        appointment.patient.toString() !== req.user._id.toString()
      ) {
        const error = new Error('Not authorized');
        error.statusCode = 403;
        throw error;
      }

      const cancellationFilter = {
        _id: appointment._id,
        status: { $nin: ['completed', 'cancelled'] },
        actualSessionStartedAt: null,
      };
      if (req.user.role === 'patient') cancellationFilter.patient = req.user._id;

      const cancelledAppointment = await Appointment.findOneAndUpdate(
        cancellationFilter,
        {
          $set: {
            status: 'cancelled',
            cancelledBy: req.user.role === 'admin' ? 'admin' : 'patient',
            cancellationReason: cancellationReason?.trim(),
          },
        },
        { new: true, runValidators: true, session }
      );
      if (!cancelledAppointment) {
        const error = new Error('Appointment changed before it could be cancelled. Please refresh and try again.');
        error.statusCode = 409;
        throw error;
      }
      appointment = cancelledAppointment;

      const slot = await Slot.findByIdAndUpdate(
        appointment.slot,
        { $set: { isBooked: false, bookedBy: null } },
        { new: true, session }
      );
      if (!slot) {
        const error = new Error('Appointment slot not found');
        error.statusCode = 409;
        throw error;
      }
    });

    res.json(appointment);
  } catch (error) {
    next(error);
  } finally {
    if (session) await session.endSession();
  }
};

// @desc  Get single appointment
// @route GET /api/appointments/:id
const getAppointmentById = async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id)
      .populate('patient', 'name email phone dateOfBirth gender')
      .populate('slot');
    if (!appointment) return res.status(404).json({ message: 'Appointment not found' });

    const patientId = appointment.patient?._id || appointment.patient;
    if (req.user.role !== 'admin' && String(patientId) !== String(req.user._id))
      return res.status(403).json({ message: 'Not authorized to view this appointment' });

    res.json(withScheduleState(appointment));
  } catch (error) {
    next(error);
  }
};

module.exports = {
  bookAppointment,
  getMyAppointments,
  getAllAppointments,
  updateStatus,
  startSession,
  endSession,
  cancelAppointment,
  getAppointmentById,
};
