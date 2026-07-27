import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

import { connectDB } from '../config/db';
import { User } from '../models/user.model';
import { logger } from '../utils/logger';

const seedAdmin = async () => {
  try {
    await connectDB();

    const email = (process.env.ADMIN_EMAIL || 'khushiwork44@gmail.com').toLowerCase();
    const password = process.env.ADMIN_PASSWORD || 'Admin@777777';

    const existingAdmin = await User.findOne({ role: 'admin' });
    if (existingAdmin) {
      existingAdmin.firstName = 'Khushi';
      existingAdmin.lastName = 'Admin';
      existingAdmin.email = email;
      existingAdmin.password = password;
      existingAdmin.isVerified = true;
      existingAdmin.isPhoneVerified = true;
      existingAdmin.employeeStatus = 'active';
      await existingAdmin.save();
      logger.info(`Admin user with role admin successfully updated to: ${email}`);
      process.exit(0);
    }

    const adminData = {
      firstName: 'Khushi',
      lastName: 'Admin',
      email,
      password,
      phone: '9999999999',
      countryCode: '+91',
      gender: 'other',
      dateOfBirth: new Date('1990-01-01'),
      preferredContactTime: '09:00 AM',
      country: 'India',
      state: 'Delhi',
      city: 'Delhi',
      role: 'admin',
      isVerified: true,
      isPhoneVerified: true,
      employeeStatus: 'active',
      termsAccepted: true,
      consentGranted: true,
      consentTimestamp: new Date(),
    };

    await User.create(adminData);
    logger.info(`Admin user successfully seeded: ${email}`);
    process.exit(0);
  } catch (error) {
    logger.error('Error seeding admin user:', error);
    process.exit(1);
  }
};

seedAdmin();
