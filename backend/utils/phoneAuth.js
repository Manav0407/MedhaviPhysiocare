const twilio = require('twilio');
const { parsePhoneNumberFromString } = require('libphonenumber-js');

let verifyService;

const isPhoneVerificationConfigured = () =>
  Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_VERIFY_SERVICE_SID
  );

const normalizePhone = value => {
  if (typeof value !== 'string' || !value.trim()) return null;
  const phone = parsePhoneNumberFromString(
    value.trim(),
    process.env.PHONE_DEFAULT_COUNTRY || 'IN'
  );
  return phone?.isValid() ? phone.number : null;
};

const getVerifyService = () => {
  if (verifyService) return verifyService;

  const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SERVICE_SID } = process.env;
  if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_VERIFY_SERVICE_SID) {
    const error = new Error('Phone verification is not configured');
    error.statusCode = 503;
    error.code = 'PHONE_VERIFICATION_NOT_CONFIGURED';
    throw error;
  }

  const client = twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN);
  verifyService = client.verify.v2.services(TWILIO_VERIFY_SERVICE_SID);
  return verifyService;
};

const sendPhoneVerification = phone =>
  getVerifyService().verifications.create({ to: phone, channel: 'sms' });

const checkPhoneVerification = async (phone, code) => {
  const result = await getVerifyService().verificationChecks.create({ to: phone, code });
  return result.status === 'approved';
};

module.exports = {
  normalizePhone,
  isPhoneVerificationConfigured,
  sendPhoneVerification,
  checkPhoneVerification,
};
