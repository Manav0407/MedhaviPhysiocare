const assert = require('node:assert/strict');
const { test } = require('node:test');
const cloudinary = require('cloudinary').v2;
const Appointment = require('../models/Appointment');
const SessionBill = require('../models/SessionBill');
const { createBill } = require('../controllers/billingController');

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

const restoreValue = (object, key, value) => {
  if (value === undefined) delete object[key];
  else object[key] = value;
};

test('requires a bill image before querying the appointment', async () => {
  const originalFindById = Appointment.findById;
  let appointmentLookupCount = 0;
  Appointment.findById = () => {
    appointmentLookupCount += 1;
    throw new Error('Appointment should not be queried without a bill image');
  };

  try {
    const response = createResponse();
    await createBill(
      { body: { appointmentId: 'appointment-id' }, user: { _id: 'admin-id' } },
      response,
      error => { throw error; }
    );

    assert.equal(response.statusCode, 400);
    assert.equal(response.body.message, 'Upload an image of the bill.');
    assert.equal(appointmentLookupCount, 0);
  } finally {
    Appointment.findById = originalFindById;
  }
});

test('creates a completed appointment bill from its image without line items', async () => {
  const originals = {
    appointmentFindById: Appointment.findById,
    billFindOne: SessionBill.findOne,
    save: SessionBill.prototype.save,
    populate: SessionBill.prototype.populate,
    uploadStream: cloudinary.uploader.upload_stream,
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  };
  const appointment = {
    _id: '64b000000000000000000001',
    status: 'completed',
    patient: { _id: '64b000000000000000000002' },
  };
  Appointment.findById = () => ({ populate: async () => appointment });
  SessionBill.findOne = async () => null;
  SessionBill.prototype.save = async function () { return this; };
  SessionBill.prototype.populate = async function () { return this; };
  cloudinary.uploader.upload_stream = (options, callback) => ({
    end: () => callback(null, {
      resource_type: 'image',
      public_id: 'physio-app/bills/test-bill',
      secure_url: 'https://images.example.test/test-bill.png',
      format: 'png',
      bytes: 1024,
    }),
  });
  process.env.CLOUDINARY_CLOUD_NAME = 'test-cloud';
  process.env.CLOUDINARY_API_KEY = 'test-key';
  process.env.CLOUDINARY_API_SECRET = 'test-secret';

  try {
    const response = createResponse();
    await createBill(
      {
        body: { appointmentId: '64b000000000000000000001' },
        file: { buffer: Buffer.from('test'), originalname: 'bill.png' },
        user: { _id: '64b000000000000000000003' },
      },
      response,
      error => { throw error; }
    );

    assert.equal(response.statusCode, 201);
    assert.equal(String(response.body.appointment), '64b000000000000000000001');
    assert.equal(String(response.body.patient), '64b000000000000000000002');
    assert.equal(response.body.billImage.url, 'https://images.example.test/test-bill.png');
    assert.equal(response.body.lineItems.length, 0);
  } finally {
    restoreValue(Appointment, 'findById', originals.appointmentFindById);
    restoreValue(SessionBill, 'findOne', originals.billFindOne);
    restoreValue(SessionBill.prototype, 'save', originals.save);
    restoreValue(SessionBill.prototype, 'populate', originals.populate);
    restoreValue(cloudinary.uploader, 'upload_stream', originals.uploadStream);
    restoreValue(process.env, 'CLOUDINARY_CLOUD_NAME', originals.cloudName);
    restoreValue(process.env, 'CLOUDINARY_API_KEY', originals.apiKey);
    restoreValue(process.env, 'CLOUDINARY_API_SECRET', originals.apiSecret);
  }
});
