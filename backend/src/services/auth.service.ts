import { User, IUser } from '../models/user.model';
import { OTP } from '../models/otp.model';
import { createAndSendOTP, verifyOTP, createAndSendPhoneOTP, verifyPhoneOTP } from './otp.service';
import { ApiError } from '../utils/apiError';
import { STATUS_CODES } from '../constants/statusCodes';
import { MESSAGES } from '../constants/messages';
import {
  generateAccessToken,
  generateRefreshToken,
  generateResetToken,
  verifyRefreshToken,
  verifyResetToken
} from '../utils/generateTokens';

import { deleteFromCloudinary } from './cloudinary.service';

export const registerUser = async (userData: any): Promise<any> => {
  const emailLower = userData.email.toLowerCase();
  const { userId, ...updateData } = userData;

  // Reject public signup attempt for admin role
  if (userData.role === 'admin') {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, "Public registration is only allowed for Employee users.");
  }

  if (userId) {
    // 1. In-place update of unverified user registration details
    const existingUser = await User.findById(userId);
    if (!existingUser) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, MESSAGES.USER.USER_NOT_FOUND);
    }
    if (existingUser.isVerified) {
      throw new ApiError(STATUS_CODES.CONFLICT, MESSAGES.AUTH.REGISTER_DUPLICATE_VERIFIED, [], "", "USER_ALREADY_EXISTS");
    }

    // Ensure the new email does not collide with other users
    const otherUser = await User.findOne({ email: emailLower, _id: { $ne: userId } });
    if (otherUser) {
      if (otherUser.isVerified) {
        throw new ApiError(STATUS_CODES.CONFLICT, MESSAGES.AUTH.REGISTER_DUPLICATE_VERIFIED, [], "", "USER_ALREADY_EXISTS");
      } else {
        let otpRecord = await OTP.findOne({ email: emailLower, purpose: 'register' });
        let otpExpiresAt = otpRecord ? otpRecord.createdAt.getTime() + 60 * 1000 : Date.now() + 60 * 1000;
        const error = new ApiError(STATUS_CODES.BAD_REQUEST, MESSAGES.AUTH.REGISTER_DUPLICATE_UNVERIFIED, [], "", "USER_NOT_VERIFIED");
        error.data = { otpExpiresAt };
        throw error;
      }
    }

    // Merge other fields, excluding password and profile picture (merged conditionally)
    const { password, confirmPassword, profilePicture, profilePicturePublicId, ...restFields } = updateData;

    // Save old profile picture to delete from Cloudinary if replacing it
    const oldPublicId = existingUser.profilePicturePublicId;

    Object.assign(existingUser, {
      ...restFields,
      email: emailLower,
      role: 'employee', // Force employee role for public signup
      profileCompleted: true,
      termsAccepted: true,
      tempPasswordChanged: true, // Self-signup user sets their own password!
    });

    if (profilePicture) {
      existingUser.profilePicture = profilePicture;
      existingUser.profilePicturePublicId = profilePicturePublicId;
    }

    // Update password only if a new password is typed
    if (password && password.trim().length > 0) {
      existingUser.password = password;
    }

    existingUser.emailOtpResends = 0;
    existingUser.phoneOtpResends = 0;
    await existingUser.save();

    // Clean up old profile picture from Cloudinary
    if (profilePicture && oldPublicId) {
      try {
        await deleteFromCloudinary(oldPublicId);
      } catch (err) {
        console.error("Failed to delete old profile picture from Cloudinary", err);
      }
    }

    // Clear old OTPs for this user's old email
    await OTP.deleteMany({ email: existingUser.email, purpose: 'register' });

    // Send new OTP and capture the record
    const otpRecord = await createAndSendOTP(existingUser.email, 'register');

    return { user: existingUser, otpRecord };
  }

  // 2. Normal creation flow
  const existingUser = await User.findOne({ email: emailLower });

  if (existingUser) {
    if (existingUser.isVerified) {
      throw new ApiError(STATUS_CODES.CONFLICT, MESSAGES.AUTH.REGISTER_DUPLICATE_VERIFIED, [], "", "USER_ALREADY_EXISTS");
    } else {
      // Check if an OTP already exists
      let otpRecord = await OTP.findOne({ email: emailLower, purpose: 'register' });
      let otpExpiresAt: number;

      if (otpRecord) {
        // OTP still valid, reuse it
        otpExpiresAt = otpRecord.createdAt.getTime() + 60 * 1000;
      } else {
        // Previous OTP expired or deleted, generate a new one
        const newOtp = await createAndSendOTP(emailLower, 'register');
        otpExpiresAt = newOtp.createdAt.getTime() + 60 * 1000;
      }

      // Throw USER_NOT_VERIFIED with the exact otpExpiresAt in data
      const error = new ApiError(STATUS_CODES.BAD_REQUEST, MESSAGES.AUTH.REGISTER_DUPLICATE_UNVERIFIED, [], "", "USER_NOT_VERIFIED");
      error.data = { otpExpiresAt };
      throw error;
    }
  }

  // Create unverified user
  const user = await User.create({
    ...updateData,
    email: emailLower,
    role: 'employee', // Force employee role for public signup
    isVerified: false,
    isPhoneVerified: false,
    profileCompleted: true,
    termsAccepted: true,
    tempPasswordChanged: true, // Self-signup user sets their own password!
    emailOtpResends: 0,
    phoneOtpResends: 0,
  });

  // Send register OTP and capture the record
  const otpRecord = await createAndSendOTP(user.email, 'register');

  return { user, otpRecord };
};

export const verifyRegisterOTP = async (email: string, otp: string) => {
  const emailLower = email.toLowerCase();
  const user = await User.findOne({ email: emailLower });
  if (!user) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, MESSAGES.USER.USER_NOT_FOUND);
  }

  if (user.isVerified) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, MESSAGES.AUTH.REGISTER_DUPLICATE_VERIFIED);
  }

  // Verifies and deletes the OTP
  await verifyOTP(user.email, otp, 'register');

  user.isVerified = true;
  user.emailOtpResends = 0; // reset resend limit counter
  await user.save();

  // Generate tokens
  const accessToken = generateAccessToken(user._id.toString());
  const refreshToken = generateRefreshToken(user._id.toString());

  user.refreshToken = refreshToken;
  await user.save();

  // Send a first phone verification OTP right after email verification completes
  let phoneOtpRecord;
  try {
    phoneOtpRecord = await createAndSendPhoneOTP(user.phone, user.email, 'phone_verify');
  } catch (err) {
    console.error("Failed to send initial phone verification SMS OTP", err);
  }

  return { 
    user, 
    accessToken, 
    refreshToken,
    phoneOtpExpiresAt: phoneOtpRecord ? phoneOtpRecord.createdAt.getTime() + 60 * 1000 : null
  };
};

export const resendVerificationOTP = async (email: string, purpose: 'register' | 'forgot_password'): Promise<any> => {
  const emailLower = email.toLowerCase();
  const user = await User.findOne({ email: emailLower });
  if (!user) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, MESSAGES.USER.USER_NOT_FOUND, [], "", "USER_NOT_FOUND");
  }

  if (purpose === 'register' && user.isVerified) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, MESSAGES.AUTH.REGISTER_DUPLICATE_VERIFIED, [], "", "USER_ALREADY_EXISTS");
  }

  if (purpose === 'forgot_password' && !user.isVerified) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, MESSAGES.AUTH.LOGIN_UNVERIFIED, [], "", "USER_NOT_VERIFIED");
  }

  // Enforce strict 5 resend attempts limit
  if (user.emailOtpResends >= 5) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, "Maximum email OTP resend attempts reached.");
  }

  user.emailOtpResends += 1;
  await user.save();

  const otpRecord = await createAndSendOTP(user.email, purpose);
  return otpRecord;
};

export const verifyPhoneOTPService = async (userId: string, otp: string) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, MESSAGES.USER.USER_NOT_FOUND);
  }

  if (user.isPhoneVerified) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, "Phone number is already verified.");
  }

  await verifyPhoneOTP(user.phone, otp, 'phone_verify');

  user.isPhoneVerified = true;
  user.phoneOtpResends = 0; // reset resend limit counter on success
  await user.save();

  return user;
};

export const resendPhoneOTPService = async (userId: string) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, MESSAGES.USER.USER_NOT_FOUND);
  }

  if (user.isPhoneVerified) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, "Phone number is already verified.");
  }

  // Enforce strict 5 resend attempts limit
  if (user.phoneOtpResends >= 5) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, "Maximum phone OTP resend attempts reached.");
  }

  user.phoneOtpResends += 1;
  await user.save();

  const otpRecord = await createAndSendPhoneOTP(user.phone, user.email, 'phone_verify');
  return otpRecord;
};

export const loginUser = async (email: string, candidatePassword: string): Promise<any> => {
  const emailLower = email.toLowerCase();
  // Select password explicitly since it is excluded by default
  const user = await User.findOne({ email: emailLower, isDeleted: false }).select('+password');
  if (!user) {
    throw new ApiError(STATUS_CODES.UNAUTHORIZED, MESSAGES.AUTH.LOGIN_INVALID);
  }

  // Explicit block checking
  if (user.employeeStatus === 'temporary_blocked' || user.employeeStatus === 'permanent_blocked') {
    throw new ApiError(STATUS_CODES.FORBIDDEN, "Your account has been blocked. Please contact the administrator.");
  }

  // Check forced temporary password change for Employee
  if (user.role === 'employee' && !user.tempPasswordChanged) {
    const isMatch = await user.comparePassword(candidatePassword);
    if (!isMatch) {
      throw new ApiError(STATUS_CODES.UNAUTHORIZED, MESSAGES.AUTH.LOGIN_INVALID);
    }
    return { tempPasswordRequired: true, userId: user._id.toString() };
  }

  if (user.role === 'admin' && !user.isVerified) {
    // Check if an OTP already exists
    let otpRecord = await OTP.findOne({ email: emailLower, purpose: 'register' });
    let otpExpiresAt: number;

    if (otpRecord) {
      // OTP still valid, reuse it
      otpExpiresAt = otpRecord.createdAt.getTime() + 60 * 1000;
    } else {
      // Previous OTP expired or deleted, generate a new one
      const newOtp = await createAndSendOTP(emailLower, 'register');
      otpExpiresAt = newOtp.createdAt.getTime() + 60 * 1000;
    }

    const error = new ApiError(STATUS_CODES.UNAUTHORIZED, MESSAGES.AUTH.LOGIN_UNVERIFIED, [], "", "USER_NOT_VERIFIED");
    error.data = { otpExpiresAt };
    throw error;
  }

  const isMatch = await user.comparePassword(candidatePassword);
  if (!isMatch) {
    throw new ApiError(STATUS_CODES.UNAUTHORIZED, MESSAGES.AUTH.LOGIN_INVALID);
  }

  // Generate tokens
  const accessToken = generateAccessToken(user._id.toString());
  const refreshToken = generateRefreshToken(user._id.toString());

  user.refreshToken = refreshToken;
  await user.save();

  // Strip password before returning
  const userObj = user.toObject() as any;
  delete userObj.password;
  delete userObj.refreshToken;

  return { user: userObj, accessToken, refreshToken };
};

export const forgotPasswordService = async (email: string): Promise<any> => {
  const emailLower = email.toLowerCase();
  const user = await User.findOne({ email: emailLower });
  if (!user) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, MESSAGES.USER.USER_NOT_FOUND, [], "", "USER_NOT_FOUND");
  }

  if (!user.isVerified) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, MESSAGES.AUTH.LOGIN_UNVERIFIED, [], "", "USER_NOT_VERIFIED");
  }

  const otpRecord = await createAndSendOTP(user.email, 'forgot_password');
  return otpRecord;
};

export const verifyForgotPasswordOTP = async (email: string, otp: string) => {
  const emailLower = email.toLowerCase();
  const user = await User.findOne({ email: emailLower });
  if (!user) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, MESSAGES.USER.USER_NOT_FOUND);
  }

  await verifyOTP(user.email, otp, 'forgot_password');

  // Generate a short-lived reset token
  const resetToken = generateResetToken(user._id.toString());
  return { resetToken };
};

export const resetPasswordService = async (resetToken: string, newPassword: string) => {
  let decoded;
  try {
    decoded = verifyResetToken(resetToken);
  } catch (error) {
    throw new ApiError(STATUS_CODES.UNAUTHORIZED, MESSAGES.AUTH.SESSION_EXPIRED);
  }

  const user = await User.findById(decoded.userId);
  if (!user) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, MESSAGES.USER.USER_NOT_FOUND);
  }

  user.password = newPassword;
  // Clear any existing refresh tokens to invalidate other sessions for security
  user.refreshToken = null;

  if (user.role === 'employee' && !user.tempPasswordChanged) {
    user.tempPasswordChanged = true;
    user.employeeStatus = 'pending_profile';
  }

  await user.save();
};

export const refreshAccessTokenService = async (oldRefreshToken: string) => {
  let decoded;
  try {
    decoded = verifyRefreshToken(oldRefreshToken);
  } catch (error) {
    throw new ApiError(STATUS_CODES.UNAUTHORIZED, MESSAGES.AUTH.SESSION_EXPIRED);
  }

  const user = await User.findById(decoded.userId).select('+refreshToken');
  if (!user || user.refreshToken !== oldRefreshToken) {
    throw new ApiError(STATUS_CODES.UNAUTHORIZED, MESSAGES.AUTH.SESSION_EXPIRED);
  }

  const accessToken = generateAccessToken(user._id.toString());
  const refreshToken = generateRefreshToken(user._id.toString());

  user.refreshToken = refreshToken;
  await user.save();

  return { accessToken, refreshToken };
};
export const logoutUser = async (userId: string) => {
  const user = await User.findById(userId);
  if (user) {
    user.refreshToken = null;
    await user.save();
  }
};
