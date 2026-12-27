const assert = require('node:assert/strict');
const { test } = require('node:test');
const User = require('../models/User');
const { updateProfile } = require('../controllers/authController');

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

test('updates and returns a patient occupation while preserving stored medical history', async () => {
  const originalFindById = User.findById;
  const patient = {
    _id: '64b000000000000000000001',
    name: 'Patient',
    role: 'patient',
    occupation: '',
    medicalHistory: 'Stored history',
    emergencyContact: {},
    save: async function () { return this; },
  };
  User.findById = async () => patient;

  try {
    const response = createResponse();
    await updateProfile(
      {
        user: { _id: patient._id },
        body: { occupation: '  Teacher  ' },
      },
      response,
      error => { throw error; }
    );

    assert.equal(response.body.occupation, 'Teacher');
    assert.equal(patient.occupation, 'Teacher');
    assert.equal(patient.medicalHistory, 'Stored history');
  } finally {
    User.findById = originalFindById;
  }
});
