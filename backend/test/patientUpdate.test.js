const assert = require('node:assert/strict');
const { test } = require('node:test');
const User = require('../models/User');
const { updatePatient } = require('../controllers/patientController');

const createResponse = () => ({
  statusCode: 200,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

test('updates patient contact and demographic details', async () => {
  const originalFindById = User.findById;
  const originalFindOne = User.findOne;
  const patient = {
    _id: '64b000000000000000000001',
    role: 'patient',
    email: 'old@example.test',
    phone: '',
    phoneVerified: false,
    dateOfBirth: null,
    save: async function () { return this; },
  };
  User.findById = async () => patient;
  User.findOne = async () => null;

  try {
    const response = createResponse();
    await updatePatient(
      {
        params: { id: patient._id },
        body: {
          email: ' New.Patient@Example.Test ',
          occupation: 'Teacher',
          dateOfBirth: '1990-04-12',
          gender: 'female',
        },
      },
      response,
      error => { throw error; }
    );

    assert.equal(response.body.email, 'new.patient@example.test');
    assert.equal(response.body.occupation, 'Teacher');
    assert.equal(response.body.gender, 'female');
    assert.equal(new Date(response.body.dateOfBirth).toISOString().slice(0, 10), '1990-04-12');
  } finally {
    User.findById = originalFindById;
    User.findOne = originalFindOne;
  }
});

test('rejects an email already used by another account', async () => {
  const originalFindById = User.findById;
  const originalFindOne = User.findOne;
  const patient = {
    _id: '64b000000000000000000001',
    role: 'patient',
    email: 'old@example.test',
    save: async () => { throw new Error('Patient must not be saved'); },
  };
  User.findById = async () => patient;
  User.findOne = async () => ({ _id: '64b000000000000000000002' });

  try {
    const response = createResponse();
    await updatePatient(
      { params: { id: patient._id }, body: { email: 'other@example.test' } },
      response,
      error => { throw error; }
    );

    assert.equal(response.statusCode, 409);
    assert.equal(response.body.message, 'Email is already in use');
  } finally {
    User.findById = originalFindById;
    User.findOne = originalFindOne;
  }
});
