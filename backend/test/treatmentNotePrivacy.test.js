const assert = require('node:assert/strict');
const { test } = require('node:test');
const TreatmentNote = require('../models/TreatmentNote');
const { getNoteByAppointment } = require('../controllers/noteController');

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

const withTreatmentNote = async (note, run) => {
  const originalFindOne = TreatmentNote.findOne;
  TreatmentNote.findOne = () => ({
    populate: async () => note,
  });
  try {
    await run();
  } finally {
    TreatmentNote.findOne = originalFindOne;
  }
};

test('does not return session notes or clinical documents to patients', async () => {
  const patientId = '64b000000000000000000002';
  const note = {
    patient: patientId,
    toObject: () => ({
      patient: patientId,
      sessionNotes: 'Private clinical notes',
      potSheet: { url: 'private-pot-sheet' },
      reassessmentSheet: { url: 'private-reassessment-sheet' },
    }),
  };

  await withTreatmentNote(note, async () => {
    const response = createResponse();
    await getNoteByAppointment(
      { params: { appointmentId: '64b000000000000000000001' }, user: { _id: patientId, role: 'patient' } },
      response,
      error => { throw error; }
    );

    assert.equal(response.body.patient, patientId);
    assert.equal('sessionNotes' in response.body, false);
    assert.equal('potSheet' in response.body, false);
    assert.equal('reassessmentSheet' in response.body, false);
  });
});

test('continues to return session notes to admins', async () => {
  const note = { sessionNotes: 'Private clinical notes' };

  await withTreatmentNote(note, async () => {
    const response = createResponse();
    await getNoteByAppointment(
      { params: { appointmentId: '64b000000000000000000001' }, user: { _id: 'admin-id', role: 'admin' } },
      response,
      error => { throw error; }
    );

    assert.equal(response.body.sessionNotes, 'Private clinical notes');
  });
});
