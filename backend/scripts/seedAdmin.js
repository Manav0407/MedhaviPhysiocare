/**
 * Run once to create the admin account:
 *   node scripts/seedAdmin.js
 *
 * Reads ADMIN_EMAIL and ADMIN_PASSWORD from .env
 */

require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const connectDB = require('../config/db');

const seedAdmin = async () => {
  await connectDB();

  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME || 'Admin';

  if (!email || !password) {
    console.error('ERROR: Set ADMIN_EMAIL and ADMIN_PASSWORD in your .env file first.');
    process.exit(1);
  }

  const existing = await User.findOne({ email });
  if (existing) {
    // Always sync role, name, and password from .env
    existing.role = 'admin';
    existing.name = name;
    existing.password = password; // pre-save hook will re-hash it
    await existing.save();
    console.log(`Admin account updated: ${email}`);
    await mongoose.disconnect();
    return;
  }

  await User.create({ name, email, password, role: 'admin' });
  console.log(`Admin account created: ${email}`);
  await mongoose.disconnect();
};

seedAdmin().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
