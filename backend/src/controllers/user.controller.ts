import { Request, Response } from 'express';
import { User } from '../models/user.model';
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
