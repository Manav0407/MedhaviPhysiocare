const assert = require('node:assert/strict');
const { test } = require('node:test');
const bcrypt = require('bcryptjs');
const { OAuth2Client } = require('google-auth-library');
const AuthSession = require('../models/AuthSession');
const Otp = require('../models/Otp');
const User = require('../models/User');
const mailer = require('../utils/mailer');

let deliveredOtp = '';
let deliveredEmail = '';
mailer.sendSecondaryAdminEmailOtp = async (email, otp) => {
  deliveredEmail = email;
  deliveredOtp = otp;
};

const {
  googleAuth,
  login,
  sendSecondaryAdminEmailOtpHandler,
  setSecondaryAdminEmail,
} = require('../controllers/authController');

const createResponse = () => ({
  cookies: [],
  statusCode: 200,
  body: null,
  cookie(name, value, options) {
    this.cookies.push({ name, value, options });
    return this;
  },
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

const restoreValue = (object, key, value) => {
  if (value === undefined) delete object[key];
  else object[key] = value;
};

test('sets a verified secondary email and password without changing Google SSO', async () => {
  const originals = {
    findById: User.findById,
    findOne: User.findOne,
    otpFindOne: Otp.findOne,
    otpFindOneAndUpdate: Otp.findOneAndUpdate,
    otpCreate: Otp.create,
    otpDeleteMany: Otp.deleteMany,
    otpDeleteOne: Otp.deleteOne,
    googleClientId: process.env.GOOGLE_CLIENT_ID,
    jwtSecret: process.env.JWT_SECRET,
  };
  const admin = {
    _id: 'admin-id',
    role: 'admin',
    email: 'google.admin@example.test',
    googleId: 'existing-google-id',
    secondaryAdminEmail: '',
    tokenVersion: 0,
    save: async () => admin,
  };
  const sentOtpRecords = [];
  let otpLookupCount = 0;
  deliveredOtp = '';
  deliveredEmail = '';
  process.env.JWT_SECRET = 'test-jwt-secret';
  process.env.GOOGLE_CLIENT_ID = 'test-google-client-id';

  User.findById = () => ({
    select: async () => admin,
    then: (resolve, reject) => Promise.resolve(admin).then(resolve, reject),
  });
  User.findOne = async () => null;
  Otp.findOne = query => {
    assert.equal(query.user.toString(), admin._id);
    assert.equal(query.purpose, 'admin-secondary-email');
    otpLookupCount += 1;
    if (otpLookupCount === 1) return { sort: async () => null };
    return Promise.resolve(sentOtpRecords[0]);
  };
  Otp.findOneAndUpdate = originals.otpFindOneAndUpdate;
  Otp.create = async record => {
    sentOtpRecords.push(record);
    return record;
  };
  Otp.deleteMany = async () => ({ deletedCount: 0 });
  Otp.deleteOne = async () => ({ deletedCount: 1 });

  try {
    const sendResponse = createResponse();
    await sendSecondaryAdminEmailOtpHandler(
      { body: { email: 'secondary.admin@example.test' }, user: { _id: admin._id } },
      sendResponse,
      error => { throw error; }
    );

    assert.equal(sendResponse.statusCode, 200);
    assert.equal(deliveredEmail, 'secondary.admin@example.test');
    assert.equal(sentOtpRecords[0].user.toString(), admin._id);

    sentOtpRecords[0].otpHash = await bcrypt.hash(deliveredOtp, 10);
    sentOtpRecords[0].expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    sentOtpRecords[0].attempts = 0;

    const saveResponse = createResponse();
    await setSecondaryAdminEmail(
      {
        body: {
          email: 'secondary.admin@example.test',
          otp: deliveredOtp,
          newPassword: 'SecurePassword1!',
        },
        user: { _id: admin._id },
      },
      saveResponse,
      error => { throw error; }
    );

    assert.equal(saveResponse.statusCode, 200);
    assert.equal(admin.email, 'google.admin@example.test');
    assert.equal(admin.googleId, 'existing-google-id');
    assert.equal(admin.secondaryAdminEmail, 'secondary.admin@example.test');
    assert.equal(admin.password, 'SecurePassword1!');
    assert.equal(saveResponse.body.hasPassword, true);
  } finally {
    for (const [object, key, value] of [
      [User, 'findById', originals.findById],
      [User, 'findOne', originals.findOne],
      [Otp, 'findOne', originals.otpFindOne],
      [Otp, 'findOneAndUpdate', originals.otpFindOneAndUpdate],
      [Otp, 'create', originals.otpCreate],
      [Otp, 'deleteMany', originals.otpDeleteMany],
      [Otp, 'deleteOne', originals.otpDeleteOne],
    ]) restoreValue(object, key, value);
    restoreValue(process.env, 'GOOGLE_CLIENT_ID', originals.googleClientId);
    restoreValue(process.env, 'JWT_SECRET', originals.jwtSecret);
  }
});

test('allows password login with the secondary email but not the Google-linked primary email', async () => {
  const originals = {
    findOne: User.findOne,
    sessionCreate: AuthSession.create,
    jwtSecret: process.env.JWT_SECRET,
    refreshSecret: process.env.JWT_REFRESH_SECRET,
  };
  const admin = {
    _id: 'admin-id',
    role: 'admin',
    email: 'google.admin@example.test',
    googleId: 'existing-google-id',
    secondaryAdminEmail: 'secondary.admin@example.test',
    password: 'stored-hash',
    isActive: true,
    tokenVersion: 0,
    matchPassword: async password => password === 'SecurePassword1!',
  };
  let sessionsCreated = 0;
  process.env.JWT_SECRET = 'test-jwt-secret';
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
  User.findOne = () => ({ select: async () => admin });
  AuthSession.create = async () => {
    sessionsCreated += 1;
    return {};
  };

  try {
    const secondaryResponse = createResponse();
    await login(
      { body: { email: 'secondary.admin@example.test', password: 'SecurePassword1!' } },
      secondaryResponse,
      error => { throw error; }
    );
    assert.equal(secondaryResponse.statusCode, 200);
    assert.equal(secondaryResponse.body.email, 'google.admin@example.test');
    assert.equal(sessionsCreated, 1);

    const primaryResponse = createResponse();
    await login(
      { body: { email: 'google.admin@example.test', password: 'SecurePassword1!' } },
      primaryResponse,
      error => { throw error; }
    );
    assert.equal(primaryResponse.statusCode, 401);
    assert.equal(sessionsCreated, 1);
  } finally {
    restoreValue(User, 'findOne', originals.findOne);
    restoreValue(AuthSession, 'create', originals.sessionCreate);
    restoreValue(process.env, 'JWT_SECRET', originals.jwtSecret);
    restoreValue(process.env, 'JWT_REFRESH_SECRET', originals.refreshSecret);
  }
});

test('links the verified secondary Google identity and signs in to the existing admin', async () => {
  const originals = {
    verifyIdToken: OAuth2Client.prototype.verifyIdToken,
    userFindOne: User.findOne,
    sessionCreate: AuthSession.create,
    googleClientId: process.env.GOOGLE_CLIENT_ID,
    jwtSecret: process.env.JWT_SECRET,
    refreshSecret: process.env.JWT_REFRESH_SECRET,
  };
  process.env.GOOGLE_CLIENT_ID = 'test-google-client-id';
  process.env.JWT_SECRET = 'test-jwt-secret';
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
  const admin = {
    _id: 'admin-id',
    role: 'admin',
    email: 'google.admin@example.test',
    googleId: 'existing-primary-google-id',
    secondaryAdminEmail: 'secondary.admin@example.test',
    secondaryAdminGoogleId: undefined,
    isActive: true,
    tokenVersion: 0,
    save: async () => admin,
  };
  OAuth2Client.prototype.verifyIdToken = async () => ({
    getPayload: () => ({
      sub: 'secondary-google-id',
      email: 'secondary.admin@example.test',
      email_verified: true,
      name: 'Secondary Admin',
    }),
  });
  User.findOne = query => {
    if (query.email) return { select: async () => null };
    if (query.secondaryAdminEmail) return { select: async () => admin };
    if (query._id) return Promise.resolve(null);
    throw new Error('Unexpected Google account lookup');
  };
  AuthSession.create = async () => ({});

  try {
    const response = createResponse();
    await googleAuth(
      { body: { credential: 'test-credential' } },
      response,
      error => { throw error; }
    );
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.role, 'admin');
    assert.equal(admin.googleId, 'existing-primary-google-id');
    assert.equal(admin.secondaryAdminGoogleId, 'secondary-google-id');
  } finally {
    OAuth2Client.prototype.verifyIdToken = originals.verifyIdToken;
    restoreValue(User, 'findOne', originals.userFindOne);
    restoreValue(AuthSession, 'create', originals.sessionCreate);
    restoreValue(process.env, 'GOOGLE_CLIENT_ID', originals.googleClientId);
    restoreValue(process.env, 'JWT_SECRET', originals.jwtSecret);
    restoreValue(process.env, 'JWT_REFRESH_SECRET', originals.refreshSecret);
  }
});

test('rejects a Google identity that does not match the linked secondary identity', async () => {
  const originals = {
    verifyIdToken: OAuth2Client.prototype.verifyIdToken,
    userFindOne: User.findOne,
    googleClientId: process.env.GOOGLE_CLIENT_ID,
  };
  process.env.GOOGLE_CLIENT_ID = 'test-google-client-id';
  OAuth2Client.prototype.verifyIdToken = async () => ({
    getPayload: () => ({
      sub: 'unlinked-google-id',
      email: 'secondary.admin@example.test',
      email_verified: true,
      name: 'Secondary Admin',
    }),
  });
  User.findOne = query => {
    if (query.email) return { select: async () => null };
    if (query.secondaryAdminEmail) {
      return {
        select: async () => ({
          _id: 'admin-id',
          role: 'admin',
          isActive: true,
          secondaryAdminGoogleId: 'existing-secondary-google-id',
        }),
      };
    }
    throw new Error('Unexpected Google account lookup');
  };

  try {
    const response = createResponse();
    await googleAuth(
      { body: { credential: 'test-credential' } },
      response,
      error => { throw error; }
    );
    assert.equal(response.statusCode, 401);
  } finally {
    OAuth2Client.prototype.verifyIdToken = originals.verifyIdToken;
    restoreValue(User, 'findOne', originals.userFindOne);
    restoreValue(process.env, 'GOOGLE_CLIENT_ID', originals.googleClientId);
  }
});
