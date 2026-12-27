require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');

const run = async () => {
  await connectDB();
  const users = mongoose.connection.collection('users');
  const indexes = await users.indexes();
  const emailIndex = indexes.find(index => index.key?.email === 1);
  const phoneIndex = indexes.find(index => index.key?.phone === 1);

  if (emailIndex && !emailIndex.partialFilterExpression) {
    await users.dropIndex(emailIndex.name);
  }

  await users.createIndex(
    { email: 1 },
    {
      name: 'email_1',
      unique: true,
      partialFilterExpression: { email: { $type: 'string' } },
    }
  );
  const hasVerifiedPhoneIndex =
    phoneIndex?.unique === true &&
    phoneIndex.partialFilterExpression?.phoneVerified === true;
  if (phoneIndex && !hasVerifiedPhoneIndex) {
    await users.dropIndex(phoneIndex.name);
  }
  if (!hasVerifiedPhoneIndex) {
    await users.createIndex(
      { phone: 1 },
      {
        name: 'verified_phone_1',
        unique: true,
        partialFilterExpression: { phoneVerified: true },
      }
    );
  }

  console.log('Phone authentication indexes are ready.');
};

run()
  .then(() => mongoose.connection.close())
  .catch(async error => {
    console.error(error);
    await mongoose.connection.close();
    process.exitCode = 1;
  });
