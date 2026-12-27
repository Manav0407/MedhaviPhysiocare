const assert = require('node:assert/strict');
const { test } = require('node:test');
const { isValidAppointmentSlotRange } = require('../utils/appointmentSlotSchedule');

test('accepts the first and last 30-minute clinic slots', () => {
  assert.equal(isValidAppointmentSlotRange('08:30', '09:00'), true);
  assert.equal(isValidAppointmentSlotRange('20:00', '20:30'), true);
});

test('rejects times outside the schedule, off-grid starts, and non-30-minute slots', () => {
  assert.equal(isValidAppointmentSlotRange('08:00', '08:30'), false);
  assert.equal(isValidAppointmentSlotRange('08:45', '09:15'), false);
  assert.equal(isValidAppointmentSlotRange('09:00', '10:00'), false);
  assert.equal(isValidAppointmentSlotRange('20:30', '21:00'), false);
});
