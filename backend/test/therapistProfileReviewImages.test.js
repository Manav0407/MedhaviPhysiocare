const assert = require('node:assert/strict');
const { test } = require('node:test');
const TherapistProfile = require('../models/TherapistProfile');
const {
  uploadGoogleReviewImages,
  removeGoogleReviewImage,
} = require('../controllers/therapistProfileController');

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

test('rejects review image uploads that exceed the gallery limit before uploading', async () => {
  const originalFindOne = TherapistProfile.findOne;
  let saveCount = 0;
  TherapistProfile.findOne = async () => ({
    name: 'Dr. Kshipra Gupta (PT)',
    googleReviewImages: Array.from({ length: 20 }, () => ({})),
    save: async () => { saveCount += 1; },
  });

  try {
    const response = createResponse();
    await uploadGoogleReviewImages(
      { files: [{}] },
      response,
      error => { throw error; }
    );

    assert.equal(response.statusCode, 400);
    assert.match(response.body.message, /up to 20 review images/);
    assert.equal(saveCount, 0);
  } finally {
    TherapistProfile.findOne = originalFindOne;
  }
});

test('rejects invalid review image indexes', async () => {
  const originalFindOne = TherapistProfile.findOne;
  let profileLookupCount = 0;
  TherapistProfile.findOne = async () => {
    profileLookupCount += 1;
    return null;
  };

  try {
    const response = createResponse();
    await removeGoogleReviewImage(
      { params: { index: '-1' } },
      response,
      error => { throw error; }
    );

    assert.equal(response.statusCode, 400);
    assert.equal(profileLookupCount, 0);
  } finally {
    TherapistProfile.findOne = originalFindOne;
  }
});
