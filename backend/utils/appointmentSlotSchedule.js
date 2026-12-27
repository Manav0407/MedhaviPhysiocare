const { timeToMinutes } = require('./clinicTime');

const SLOT_DURATION_MINUTES = 30;
const CLINIC_START_MINUTES = 8 * 60 + 30;
const CLINIC_END_MINUTES = 20 * 60 + 30;

const isValidAppointmentSlotRange = (startTime, endTime) => {
  const startMinutes = timeToMinutes(startTime);
  const endMinutes = timeToMinutes(endTime);

  return startMinutes !== null &&
    endMinutes !== null &&
    startMinutes >= CLINIC_START_MINUTES &&
    endMinutes <= CLINIC_END_MINUTES &&
    (startMinutes - CLINIC_START_MINUTES) % SLOT_DURATION_MINUTES === 0 &&
    endMinutes - startMinutes === SLOT_DURATION_MINUTES;
};

module.exports = { isValidAppointmentSlotRange };
