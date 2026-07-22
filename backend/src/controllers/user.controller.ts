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

  const changedFields: string[] = [];

  editableFields.forEach((field) => {
    if (req.body[field] !== undefined) {
      const existingVal = (user as any)[field];
      const newVal = req.body[field];

      let isDifferent = false;
      if (existingVal instanceof Date) {
        try {
          const existingDateStr = new Date(existingVal).toISOString().split('T')[0];
          const newDateStr = new Date(newVal).toISOString().split('T')[0];
          isDifferent = existingDateStr !== newDateStr;
        } catch {
          isDifferent = true;
        }
      } else if (typeof existingVal === 'boolean' || typeof newVal === 'boolean') {
        const boolNew = newVal === true || newVal === 'true';
        isDifferent = Boolean(existingVal) !== boolNew;
      } else {
        isDifferent = String(existingVal ?? '').trim() !== String(newVal ?? '').trim();
      }

      if (isDifferent) {
        changedFields.push(field);
        (user as any)[field] = req.body[field];
      }
    }
  });

  // If employee completed their profile for the first time, transition status from pending_profile to pending_verification
  if (user.role === 'employee' && user.employeeStatus === 'pending_profile') {
    user.employeeStatus = 'pending_verification';
  }
  user.profileCompleted = true;

  await user.save();

  // Log dynamic audit action type with genuinely modified fields only
  const actor = (req as any).user;
  const isSelfUpdate = actor._id.toString() === user._id.toString();
  const auditAction = user.role === 'admin' ? (isSelfUpdate ? 'ADMIN_UPDATED' : 'ADMIN_UPDATED') : (isSelfUpdate ? 'PROFILE_UPDATED' : 'EMPLOYEE_UPDATED');

  await logAction(
    actor._id.toString(),
    actor.email,
    auditAction,
    user._id.toString(),
    user.email,
    { fieldsUpdated: changedFields }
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

  // Log audit event for profile picture update
  const actor = (req as any).user;
  const auditAction = user.role === 'admin' ? 'ADMIN_UPDATED' : 'PROFILE_UPDATED';
  await logAction(
    actor._id.toString(),
    actor.email,
    auditAction,
    user._id.toString(),
    user.email,
    { fieldsUpdated: ['profilePicture'] }
  );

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

  // Log audit event for profile picture deletion
  const delActor = (req as any).user;
  const delAuditAction = user.role === 'admin' ? 'ADMIN_UPDATED' : 'PROFILE_UPDATED';
  await logAction(
    delActor._id.toString(),
    delActor.email,
    delAuditAction,
    user._id.toString(),
    user.email,
    { fieldsUpdated: ['profilePicture'] }
  );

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
  const originalEmail = user.email;

  // 1. Calculate historical metrics for the archive
  const totalTasks = await Task.countDocuments({ userId: user._id });
  const totalProjects = await Project.countDocuments({ employees: user._id });

  const deletionTime = new Date();
  const anonymizedEmailHandle = `deleted_${deletionTime.getTime()}_${originalEmail}`;

  // 2. Create structured, DPDP 2023-compliant ArchivedUser record
  await ArchivedUser.create({
    originalUserId: user._id,
    anonymizedEmailHandle,
    role: user.role,
    deletionReason: 'User Self-Deletion Request',
    deletedBy: user._id,
    dpdpConsentWithdrawn: true,
    dpdpWithdrawalTimestamp: deletionTime,
    retentionReason: 'Section 8(7) DPDP Act 2023 — Statutory Audit Retention',
    personalDataSnapshot: {
      firstName: user.firstName,
      lastName: user.lastName,
      email: originalEmail,
      phone: user.phone || '',
      countryCode: user.countryCode || '',
      gender: user.gender || '',
      dateOfBirth: user.dateOfBirth,
      country: user.country || '',
      state: user.state || '',
      city: user.city || '',
      profilePicturePublicId: user.profilePicturePublicId || '',
      consentGranted: user.consentGranted || false,
      consentTimestamp: user.consentTimestamp,
    },
    totalTasksAssigned: totalTasks,
    totalProjectsInvolved: totalProjects,
    archivedAt: deletionTime,
  });

  // 3. Remove remote profile picture asset from Cloudinary if present
  if (user.profilePicturePublicId) {
    try {
      await deleteFromCloudinary(user.profilePicturePublicId);
    } catch (e) {
      console.error("Non-blocking: Failed to delete avatar on account removal:", e);
    }
  }

  // 4. Soft delete associated task assignments
  await Task.updateMany(
    { userId: user._id },
    { $set: { isDeleted: true, deletedAt: deletionTime } }
  );

  // 5. Anonymize PII in active User schema (DPDP 2023 Right to Erasure compliance)
  user.firstName = 'Deleted';
  user.lastName = 'User';
  user.email = anonymizedEmailHandle; // Frees original email for future signups!
  user.phone = '';
  user.countryCode = '';
  user.profilePicture = '';
  user.profilePicturePublicId = '';
  user.isDeleted = true;
  user.deletedAt = deletionTime;
  user.refreshToken = null;
  await user.save();

  // 6. Log audit action
  await logAction(
    userIdStr,
    anonymizedEmailHandle,
    'ACCOUNT_DELETED',
    userIdStr,
    anonymizedEmailHandle,
    { dpdpCompliantErasure: true }
  );

  // 7. Force disconnect active WebSockets and clear session cookies
  const isProduction = process.env.NODE_ENV === 'production';
  res.clearCookie('accessToken', { httpOnly: true, secure: isProduction, sameSite: 'lax' });
  res.clearCookie('refreshToken', { httpOnly: true, secure: isProduction, sameSite: 'lax' });
  res.clearCookie('resetToken', { httpOnly: true, secure: isProduction, sameSite: 'lax' });

  const { disconnectUserSockets } = require('../config/socket');
  await disconnectUserSockets(userIdStr);

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, "Please note that your account has been permanently deleted in accordance with data privacy regulations.")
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
