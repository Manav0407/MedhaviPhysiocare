const nodemailer = require('nodemailer');

const createTransporter = () => {
  const host = process.env.SMTP_HOST || process.env.EMAIL_HOST;
  const port = parseInt(process.env.SMTP_PORT || process.env.EMAIL_PORT || '587', 10);
  const user = process.env.SMTP_USER || process.env.EMAIL_USER;
  // Gmail App Passwords are displayed with spaces but must be used without them
  const pass = (process.env.SMTP_PASS || process.env.EMAIL_PASS || '').replace(/\s/g, '');

  if (!host || !user || !pass) {
    throw new Error('SMTP credentials are not configured. Set SMTP_HOST, SMTP_USER, SMTP_PASS in .env');
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
};

const fromName = () => process.env.SMTP_FROM_NAME || 'Medhavi Physiocare';
const fromEmail = () => process.env.SMTP_USER || process.env.EMAIL_USER;

const emailWrapper = (bodyHtml) => `
  <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
    <div style="background: #725C3A; padding: 24px; text-align: center;">
      <h1 style="color: #fff; margin: 0; font-size: 1.4rem;">🩺 Medhavi Physiocare</h1>
      <p style="color: #f5efe6; margin: 4px 0 0; font-size: 0.85rem;">Dr. Kshipra Gupta (PT)</p>
    </div>
    <div style="padding: 32px;">
      ${bodyHtml}
      <p style="color: #94a3b8; font-size: 0.8rem; margin-top: 20px;">
        If you did not request this, please ignore this email.
      </p>
    </div>
  </div>
`;

const otpBox = (otp) => `
  <div style="background: #fdf8f0; border: 2px dashed #725C3A; border-radius: 10px; padding: 20px;
    text-align: center; letter-spacing: 12px; font-size: 2rem; font-weight: 700; color: #725C3A;">
    ${otp}
  </div>
`;

/**
 * Send registration OTP email.
 */
const sendOtpEmail = async (to, otp) => {
  const transporter = createTransporter();
  await transporter.sendMail({
    from: `"${fromName()}" <${fromEmail()}>`,
    to,
    subject: 'Your Medhavi Physiocare Registration OTP',
    html: emailWrapper(`
      <h2 style="margin: 0 0 8px; font-size: 1.1rem; color: #1e293b;">Verify your email</h2>
      <p style="color: #64748b; margin: 0 0 24px;">
        Use the OTP below to complete your registration. It expires in <strong>5 minutes</strong>.
      </p>
      ${otpBox(otp)}
    `),
  });
};

/**
 * Send password reset OTP email.
 */
const sendPasswordResetEmail = async (to, otp) => {
  const transporter = createTransporter();
  await transporter.sendMail({
    from: `"${fromName()}" <${fromEmail()}>`,
    to,
    subject: 'Medhavi Physiocare – Password Reset OTP',
    html: emailWrapper(`
      <h2 style="margin: 0 0 8px; font-size: 1.1rem; color: #1e293b;">Reset your password</h2>
      <p style="color: #64748b; margin: 0 0 24px;">
        We received a request to reset the password for this account.
        Use the OTP below — it expires in <strong>5 minutes</strong>.
      </p>
      ${otpBox(otp)}
      <p style="color: #64748b; font-size: 0.85rem; margin-top: 16px;">
        If you did not request a password reset, you can safely ignore this email.
        Your password will not change.
      </p>
    `),
  });
};

const sendSecondaryAdminEmailOtp = async (to, otp) => {
  const transporter = createTransporter();
  await transporter.sendMail({
    from: `"${fromName()}" <${fromEmail()}>`,
    to,
    subject: 'Medhavi Physiocare – Admin Email Verification',
    html: emailWrapper(`
      <h2 style="margin: 0 0 8px; font-size: 1.1rem; color: #1e293b;">Verify your admin email</h2>
      <p style="color: #64748b; margin: 0 0 24px;">
        Use this code to set up admin sign-in. It expires in <strong>5 minutes</strong>.
      </p>
      ${otpBox(otp)}
    `),
  });
};

module.exports = { sendOtpEmail, sendPasswordResetEmail, sendSecondaryAdminEmailOtp };
