const CLINIC_TIME_ZONE = process.env.CLINIC_TIME_ZONE || 'Asia/Kolkata';

const currentClinicDateTimeKey = () => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: CLINIC_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`;
};

const storedDateKey = date => new Date(date).toISOString().slice(0, 10);

const clinicDateTimeKey = date => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: CLINIC_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(date));
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`;
};

const timeToMinutes = time => {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time || '');
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
};

const scheduledDateTimeKey = (date, time) =>
  `${storedDateKey(date)}T${time}`;

const isPastClinicTime = (date, startTime) =>
  `${storedDateKey(date)}T${startTime}` <= currentClinicDateTimeKey();

const isClinicTimePast = (date, time) =>
  `${storedDateKey(date)}T${time}` <= currentClinicDateTimeKey();

const isValidDateKey = date => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && storedDateKey(parsed) === date;
};

const currentClinicDateKey = () => currentClinicDateTimeKey().slice(0, 10);

module.exports = {
  isPastClinicTime,
  isClinicTimePast,
  clinicDateTimeKey,
  timeToMinutes,
  scheduledDateTimeKey,
  isValidDateKey,
  currentClinicDateKey,
};