import { Request, Response } from 'express';
import { User } from '../models/user.model';
import { Project } from '../models/project.model';
import { Task } from '../models/task.model';
import { ArchivedUser } from '../models/archivedUser.model';
import { uploadToCloudinary, deleteFromCloudinary } from '../services/cloudinary.service';
import { ApiResponse } from '../utils/apiResponse';
import { ApiError } from '../utils/apiError';
import { STATUS_CODES } from '../constants/statusCodes';
import { MESSAGES } from '../constants/messages';
import { asyncHandler } from '../utils/asyncHandler';
import { logAction } from '../services/audit.service';

export const getProfile = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById((req as any).user._id);
  if (!user) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, MESSAGES.USER.USER_NOT_FOUND);
  }

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, user, MESSAGES.USER.PROFILE_FETCH_SUCCESS)
  );
});

export const updateProfile = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById((req as any).user._id);
  if (!user) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, MESSAGES.USER.USER_NOT_FOUND);
  }

  // Explicit employee email and phone restriction checks
  if (user.role === 'employee') {
    if (req.body.email !== undefined && req.body.email !== user.email) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "Email address is assigned by your administrator and cannot be modified.");
    }
    if (req.body.phone !== undefined && req.body.phone !== user.phone) {
      if (user.isPhoneVerified && user.employeeStatus !== 'pending_profile') {
        throw new ApiError(STATUS_CODES.BAD_REQUEST, "Phone number updates must be verified via OTP flow and cannot be modified directly.");
      }
    }
  }

  // Update allowed fields (email, phone, countryCode must go through dedicated verifications once set/verified)
  const editableFields = [
    'firstName', 'lastName',
    'gender', 'dateOfBirth', 'preferredContactTime',
    'country', 'state', 'city', 'newsletterSubscribed'
  ];

  if (!user.phone || !user.isPhoneVerified || user.employeeStatus === 'pending_profile') {
    editableFields.push('phone', 'countryCode');
  }

  editableFields.forEach((field) => {
    if (req.body[field] !== undefined) {
      (user as any)[field] = req.body[field];
    }
  });

  // If employee completed their profile for the first time, transition status from pending_profile to pending_verification
  if (user.role === 'employee' && user.employeeStatus === 'pending_profile') {
    user.employeeStatus = 'pending_verification';
  }
  user.profileCompleted = true;

  await user.save();

  // Log the EMPLOYEE_UPDATED audit event
  const actor = (req as any).user;
  await logAction(
    actor._id.toString(),
    actor.email,
    'EMPLOYEE_UPDATED',
    user._id.toString(),
    user.email,
    { fieldsUpdated: Object.keys(req.body).filter(f => editableFields.includes(f)) }
  );

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, user, MESSAGES.USER.PROFILE_UPDATE_SUCCESS)
  );
});

export const updateProfilePicture = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById((req as any).user._id);
  if (!user) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, MESSAGES.USER.USER_NOT_FOUND);
  }

  if (!req.file) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, "Please upload a profile picture file.");
  }

  // Upload new image
  const uploadResult = await uploadToCloudinary(req.file.buffer, 'eump/profiles');

  // Keep reference to old photo
  const oldPublicId = user.profilePicturePublicId;

  // Save new url
  user.profilePicture = uploadResult.secure_url;
  user.profilePicturePublicId = uploadResult.public_id;
  await user.save();

  // Clean up old file from Cloudinary (ignore errors if no old image exists)
  if (oldPublicId) {
    try {
      await deleteFromCloudinary(oldPublicId);
    } catch (e) {
      // Non-blocking log
      console.error("Failed to delete old profile image:", e);
    }
  }

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, user, MESSAGES.USER.PROFILE_PICTURE_UPDATE_SUCCESS)
  );
});

export const deleteProfilePicture = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById((req as any).user._id);
  if (!user) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, MESSAGES.USER.USER_NOT_FOUND);
  }

  const oldPublicId = user.profilePicturePublicId;

  // Reset fields
  user.profilePicture = '';
  user.profilePicturePublicId = '';
  await user.save();

  // Delete from Cloudinary
  if (oldPublicId) {
    await deleteFromCloudinary(oldPublicId);
  }

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, user, MESSAGES.USER.PROFILE_PICTURE_DELETE_SUCCESS)
  );
});

export const deleteAccount = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById((req as any).user._id);
  if (!user) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, MESSAGES.USER.USER_NOT_FOUND);
  }

  if (user.role === 'admin') {
    throw new ApiError(STATUS_CODES.FORBIDDEN, "Admin accounts cannot be deleted.");
  }

  const userIdStr = user._id.toString();

  // 1. Gather all tasks, projects, and employees to archive
  let tasks: any[] = [];
  let projects: any[] = [];
  let employees: any[] = [];

  if ((user.role as string) === 'admin') {
    // Admin: Archive everything in the tenant
    tasks = await Task.find();
    projects = await Project.find();
    employees = await User.find({ role: 'employee', isDeleted: false });
  } else {
    // Employee: Archive their tasks
    tasks = await Task.find({ userId: user._id });
  }

  // 2. Create ArchivedUser payload
  const archivePayload = {
    user: user.toObject(),
    tasks: tasks.map(t => t.toObject()),
    projects: projects.map(p => p.toObject()),
    employees: employees.map(e => e.toObject()),
  };

  await ArchivedUser.create({
    userId: user._id,
    role: user.role,
    payload: archivePayload,
  });

  // 3. Soft Delete live records and set isDeleted and deletedAt flags
  const deletionTime = new Date();
  if ((user.role as string) === 'admin') {
    // Soft delete all employees
    await User.updateMany(
      { role: 'employee' },
      { $set: { isDeleted: true, deletedAt: deletionTime, refreshToken: null } }
    );
    // Soft delete all projects
    await Project.updateMany(
      {},
      { $set: { isDeleted: true, deletedAt: deletionTime } }
    );
    // Soft delete all tasks
    await Task.updateMany(
      {},
      { $set: { isDeleted: true, deletedAt: deletionTime } }
    );
  } else {
    // Employee: Soft delete their task assignments
    await Task.updateMany(
      { userId: user._id },
      { $set: { isDeleted: true, deletedAt: deletionTime } }
    );
  }

  // Soft delete the user itself
  user.isDeleted = true;
  user.deletedAt = deletionTime;
  user.refreshToken = null;
  await user.save();

  // 4. Force disconnect sockets and clear session cookies
  const isProduction = process.env.NODE_ENV === 'production';
  res.clearCookie('accessToken', { httpOnly: true, secure: isProduction, sameSite: 'lax' });
  res.clearCookie('refreshToken', { httpOnly: true, secure: isProduction, sameSite: 'lax' });
  res.clearCookie('resetToken', { httpOnly: true, secure: isProduction, sameSite: 'lax' });

  // Import dynamic socket functions to terminate active socket connections
  const { disconnectUserSockets } = require('../config/socket');
  await disconnectUserSockets(userIdStr);

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, "Please note that your account has been permanently deleted.")
  );
});

export const exportData = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById((req as any).user._id);
  if (!user) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, MESSAGES.USER.USER_NOT_FOUND);
  }

  let tasks = [];
  let projects = [];

  if (user.role === 'admin') {
    tasks = await Task.find({ isDeleted: { $ne: true } });
    projects = await Project.find({ isDeleted: { $ne: true } });
  } else {
    tasks = await Task.find({ userId: user._id });
    projects = await Project.find({ employees: user._id });
  }

  const exportPayload = {
    profile: {
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      phone: user.phone,
      countryCode: user.countryCode,
      gender: user.gender,
      dateOfBirth: user.dateOfBirth,
      preferredContactTime: user.preferredContactTime,
      country: user.country,
      state: user.state,
      city: user.city,
      role: user.role,
      consentGranted: user.consentGranted,
      consentTimestamp: user.consentTimestamp,
      createdAt: (user as any).createdAt,
    },
    tasks: tasks.map(t => ({
      title: t.title,
      description: t.description,
      priority: t.priority,
      status: t.status,
      dueDate: t.dueDate,
      dueTime: t.dueTime,
      createdAt: (t as any).createdAt,
    })),
    projects: projects.map(p => ({
      name: p.name,
      description: p.description,
      status: p.status,
      createdAt: (p as any).createdAt,
    })),
  };

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, exportPayload, "Please note that your personal data has been exported successfully.")
  );
});
