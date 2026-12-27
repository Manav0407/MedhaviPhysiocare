const Slot = require('../models/Slot');
const { currentClinicDateKey, isPastClinicTime, isValidDateKey } = require('../utils/clinicTime');
const { isValidAppointmentSlotRange } = require('../utils/appointmentSlotSchedule');

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

const timeToMinutes = time => {
  const match = typeof time === 'string' && time.match(TIME_PATTERN);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
};

const slotsOverlap = (first, second) =>
  first.startMinutes < second.endMinutes && first.endMinutes > second.startMinutes;

// @desc  Get available slots by date
// @route GET /api/slots?date=YYYY-MM-DD
const getSlotsByDate = async (req, res, next) => {
  try {
    const { date } = req.query;
    if (!date) return res.status(400).json({ message: 'Date is required' });
    if (!isValidDateKey(date)) return res.status(400).json({ message: 'Date must use YYYY-MM-DD format' });
    if (date < currentClinicDateKey())
      return res.status(400).json({ message: 'Past dates are not available for booking' });

    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setHours(23, 59, 59, 999);

    const slots = await Slot.find({ date: { $gte: start, $lte: end } })
      .select('date startTime endTime isBooked isBlocked')
      .sort({ startTime: 1 })
      .lean();
    res.json(slots.map(slot => {
      const isPast = isPastClinicTime(slot.date, slot.startTime);
      const isOutsideSchedule = !isValidAppointmentSlotRange(slot.startTime, slot.endTime);
      return {
        ...slot,
        isPast,
        isBlocked: slot.isBlocked || isPast || isOutsideSchedule,
        isAutomaticallyBlocked: isPast,
      };
    }));
  } catch (error) {
    next(error);
  }
};

// @desc  Get all slots (admin)
// @route GET /api/slots/all
const getAllSlots = async (req, res, next) => {
  try {
    const { date } = req.query;
    const filter = {};

    if (date) {
      if (!isValidDateKey(date))
        return res.status(400).json({ message: 'Date must use YYYY-MM-DD format' });

      const start = new Date(date);
      start.setHours(0, 0, 0, 0);
      const end = new Date(date);
      end.setHours(23, 59, 59, 999);
      filter.date = { $gte: start, $lte: end };
    }

    const slots = await Slot.find(filter)
      .populate('bookedBy', 'name email phone')
      .sort({ date: 1, startTime: 1 })
      .lean();
    res.json(slots.map(slot => {
      const isPast = isPastClinicTime(slot.date, slot.startTime);
      return {
        ...slot,
        isPast,
        isBlocked: slot.isBlocked || isPast,
        isAutomaticallyBlocked: isPast,
      };
    }));
  } catch (error) {
    next(error);
  }
};

// @desc  Create slot(s) - admin
// @route POST /api/slots
const createSlots = async (req, res, next) => {
  try {
    const { date, slots } = req.body;
    if (!date || !Array.isArray(slots) || !slots.length)
      return res.status(400).json({ message: 'Date and slots array are required' });
    if (!isValidDateKey(date))
      return res.status(400).json({ message: 'Date must use YYYY-MM-DD format' });
    if (date < currentClinicDateKey())
      return res.status(400).json({ message: 'Past dates are not available for slots' });

    const requestedSlots = [];
    for (const slot of slots) {
      const startMinutes = timeToMinutes(slot?.startTime);
      const endMinutes = timeToMinutes(slot?.endTime);
      if (!isValidAppointmentSlotRange(slot?.startTime, slot?.endTime)) {
        return res.status(400).json({
          message: 'Every slot must be a valid 30-minute interval within the clinic schedule (08:30-20:30)',
        });
      }
      if (isPastClinicTime(new Date(date), slot.startTime)) {
        return res.status(400).json({ message: 'Cannot create a slot whose start time has passed' });
      }

      requestedSlots.push({
        startTime: slot.startTime,
        endTime: slot.endTime,
        startMinutes,
        endMinutes,
      });
    }

    for (let index = 0; index < requestedSlots.length; index += 1) {
      const overlapsAnotherRequest = requestedSlots
        .slice(index + 1)
        .some(slot => slotsOverlap(requestedSlots[index], slot));
      if (overlapsAnotherRequest)
        return res.status(400).json({ message: 'Selected slots cannot overlap' });
    }

    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setHours(23, 59, 59, 999);
    const existingSlots = await Slot.find({ date: { $gte: start, $lte: end } })
      .select('startTime endTime')
      .lean();
    const existingRanges = existingSlots.map(slot => ({
      startMinutes: timeToMinutes(slot.startTime),
      endMinutes: timeToMinutes(slot.endTime),
    }));

    if (requestedSlots.some(requested => existingRanges.some(existing => slotsOverlap(requested, existing))))
      return res.status(409).json({ message: 'One or more selected slots overlap an existing slot' });

    const created = await Slot.insertMany(
      requestedSlots.map(slot => ({
        date: new Date(date),
        startTime: slot.startTime,
        endTime: slot.endTime,
      }))
    );

    res.status(201).json({ message: `${created.length} slot(s) created`, slots: created });
  } catch (error) {
    if (error?.code === 11000)
      return res.status(409).json({ message: 'One or more selected slots already exist' });
    next(error);
  }
};

// @desc  Block / unblock a slot - admin
// @route PUT /api/slots/:id/block
const toggleBlockSlot = async (req, res, next) => {
  try {
    const slot = await Slot.findById(req.params.id);
    if (!slot) return res.status(404).json({ message: 'Slot not found' });
    if (isPastClinicTime(slot.date, slot.startTime))
      return res.status(400).json({ message: 'Past slots are automatically unavailable and cannot be changed' });
    if (slot.isBooked) return res.status(400).json({ message: 'Cannot block a booked slot' });
    slot.isBlocked = !slot.isBlocked;
    await slot.save();
    res.json({ message: `Slot ${slot.isBlocked ? 'blocked' : 'unblocked'}`, slot });
  } catch (error) {
    next(error);
  }
};

// @desc  Delete a slot - admin
// @route DELETE /api/slots/:id
const deleteSlot = async (req, res, next) => {
  try {
    const slot = await Slot.findById(req.params.id);
    if (!slot) return res.status(404).json({ message: 'Slot not found' });
    if (slot.isBooked) return res.status(400).json({ message: 'Cannot delete a booked slot' });
    await slot.deleteOne();
    res.json({ message: 'Slot deleted' });
  } catch (error) {
    next(error);
  }
};

module.exports = { getSlotsByDate, getAllSlots, createSlots, toggleBlockSlot, deleteSlot };
