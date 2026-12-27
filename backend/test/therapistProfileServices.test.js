const assert = require('node:assert/strict');
const { test } = require('node:test');
const TherapistProfile = require('../models/TherapistProfile');
const defaultWhyChooseUs = require('../utils/defaultWhyChooseUs');
const { getProfile } = require('../controllers/therapistProfileController');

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

test('migrates the default services to the current title-only service list', async () => {
  const originalFindOne = TherapistProfile.findOne;
  const profile = {
    name: 'Dr. Kshipra Gupta (PT)',
    services: [
      { title: 'Orthopaedic Manual Therapy' },
      { title: 'Dry Needling Therapy' },
      { title: 'Sports & Injury Rehab' },
      { title: 'Posture & Ergonomics' },
    ],
    save: async () => profile,
  };
  TherapistProfile.findOne = async () => profile;

  try {
    const response = createResponse();
    await getProfile({}, response, error => { throw error; });

    assert.deepEqual(
      profile.services.map(service => service.title),
      [
        'Corrective manual therapy',
        'Targeted exercise therapy',
        'Phasewise mobility, strength and endurance training',
        'Postural re-education',
        'Functional training',
        'Myofascial release (MFR)',
        'Advanced electrotherapy',
        'Pain management program',
        'Balance and gait re-training',
        'Dry needling and dry cupping',
        'Personalised rehab plans',
        'Home visits and tele consultations available',
      ]
    );
    assert.equal('desc' in profile.services[0], false);
    assert.deepEqual(profile.whyChooseUs, defaultWhyChooseUs);
  } finally {
    TherapistProfile.findOne = originalFindOne;
  }
});
