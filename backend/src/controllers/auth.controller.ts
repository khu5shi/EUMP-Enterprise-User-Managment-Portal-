import { Request, Response, NextFunction } from 'express';
import {
  registerUser,
  verifyRegisterOTP,
  resendVerificationOTP,
  loginUser,
  forgotPasswordService,
  verifyForgotPasswordOTP,
  resetPasswordService,
  refreshAccessTokenService,
  logoutUser,
  verifyPhoneOTPService,
  resendPhoneOTPService
} from '../services/auth.service';
import { uploadToCloudinary, deleteFromCloudinary } from '../services/cloudinary.service';
import { ApiResponse } from '../utils/apiResponse';
import { ApiError } from '../utils/apiError';
import { STATUS_CODES } from '../constants/statusCodes';
import { MESSAGES } from '../constants/messages';
import { ENV } from '../config/env';
import { asyncHandler } from '../utils/asyncHandler';
import { verifyAccessToken, generateResetToken, generateAccessToken, generateRefreshToken } from '../utils/generateTokens';
import { PendingVerification } from '../models/pendingVerification.model';
import { PendingRegistration } from '../models/pendingRegistration.model';
import { User } from '../models/user.model';
import { OTP } from '../models/otp.model';
import { createAndSendOTP, createAndSendPhoneOTP, verifyOTP, verifyPhoneOTP } from '../services/otp.service';

// Cookie helper
const setTokenCookies = (
  res: Response,
  accessToken: string,
  refreshToken?: string
) => {
  const isProduction = ENV.NODE_ENV === 'production';

  res.cookie('accessToken', accessToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    maxAge: 15 * 60 * 1000, // 15 mins
  });

  if (refreshToken) {
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });
  }
};

const clearCookies = (res: Response) => {
  const isProduction = ENV.NODE_ENV === 'production';
  res.clearCookie('accessToken', { httpOnly: true, secure: isProduction, sameSite: 'lax' });
  res.clearCookie('refreshToken', { httpOnly: true, secure: isProduction, sameSite: 'lax' });
  res.clearCookie('resetToken', { httpOnly: true, secure: isProduction, sameSite: 'lax' });
};

export const register = asyncHandler(async (req: Request, res: Response, next: NextFunction) => {
  let profilePicture = '';
  let profilePicturePublicId = '';

  const emailLower = req.body.email?.toLowerCase();
  if (!emailLower) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, "Email address is required.");
  }

  try {
    // 1. Verify pre-registration verification state
    const pending = await PendingVerification.findOne({ email: emailLower });
    if (!pending || !pending.isEmailVerified || !pending.isPhoneVerified) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "Please verify both email and phone numbers inline before creating your account.");
    }

    // 2. Check if user is already registered (conflict check fallback)
    const existingUser = await User.findOne({ email: emailLower, isDeleted: false });
    if (existingUser) {
      throw new ApiError(STATUS_CODES.CONFLICT, MESSAGES.AUTH.REGISTER_DUPLICATE_VERIFIED);
    }

    // If a profile picture is uploaded, upload to Cloudinary first
    if (req.file) {
      const uploadResult = await uploadToCloudinary(req.file.buffer, 'eump/profiles');
      profilePicture = uploadResult.secure_url;
      profilePicturePublicId = uploadResult.public_id;
    }

    const userData = {
      ...req.body,
      profilePicture,
      profilePicturePublicId,
      email: emailLower,
      role: 'employee', // Force employee role for public signup
      isVerified: true,
      isPhoneVerified: true,
      employeeStatus: 'active',
      tempPasswordChanged: true, // Self-signup user sets their own password!
      emailOtpResends: 0,
      phoneOtpResends: 0,
    };

    const user = await User.create(userData);

    // Delete verification record and progress record
    await PendingVerification.deleteOne({ email: emailLower });
    await PendingRegistration.deleteOne({ email: emailLower });

    // Generate tokens and log in user directly
    const accessToken = generateAccessToken(user._id.toString());
    const refreshToken = generateRefreshToken(user._id.toString());
    setTokenCookies(res, accessToken, refreshToken);

    res.status(STATUS_CODES.CREATED).json(
      new ApiResponse(STATUS_CODES.CREATED, { user }, "Account created successfully.")
    );
  } catch (error) {
    // Rollback uploaded image in Cloudinary if user creation failed
    if (profilePicturePublicId) {
      await deleteFromCloudinary(profilePicturePublicId);
    }
    next(error);
  }
});

export const verifyRegister = asyncHandler(async (req: Request, res: Response) => {
  const { email, otp } = req.body;
  const { user, accessToken, refreshToken, phoneOtpExpiresAt } = await verifyRegisterOTP(email, otp);

  setTokenCookies(res, accessToken, refreshToken);

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, { user, phoneOtpExpiresAt }, MESSAGES.AUTH.VERIFICATION_SUCCESS)
  );
});

export const resendOTP = asyncHandler(async (req: Request, res: Response) => {
  const { email, purpose } = req.body;
  const otpRecord = await resendVerificationOTP(email, purpose);
  const otpExpiresAt = otpRecord.createdAt.getTime() + 60 * 1000;

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, { otpExpiresAt }, MESSAGES.AUTH.OTP_SENT)
  );
});

export const verifyPhone = asyncHandler(async (req: Request, res: Response) => {
  const userId = (req as any).user?._id || verifyAccessToken(req.cookies.accessToken).userId;
  const { otp } = req.body;

  const user = await verifyPhoneOTPService(userId.toString(), otp);

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, { user }, "Phone verified successfully.")
  );
});

export const resendPhoneOTPController = asyncHandler(async (req: Request, res: Response) => {
  const userId = (req as any).user?._id || verifyAccessToken(req.cookies.accessToken).userId;
  const otpRecord = await resendPhoneOTPService(userId.toString());
  const otpExpiresAt = otpRecord.createdAt.getTime() + 60 * 1000;

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, { otpExpiresAt }, "Phone verification code sent successfully.")
  );
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body;
  const result = await loginUser(email, password);

  if (result.tempPasswordRequired) {
    const resetToken = generateResetToken(result.userId);
    const isProduction = ENV.NODE_ENV === 'production';
    res.cookie('resetToken', resetToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'lax',
      maxAge: 15 * 60 * 1000, // 15 mins
    });
    return res.status(STATUS_CODES.OK).json(
      new ApiResponse(STATUS_CODES.OK, { tempPasswordRequired: true }, "Temporary password verified. Please change your password.")
    );
  }

  const { user, accessToken, refreshToken } = result;
  setTokenCookies(res, accessToken, refreshToken);

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, { user }, MESSAGES.AUTH.LOGIN_SUCCESS)
  );
});

export const forgotPassword = asyncHandler(async (req: Request, res: Response) => {
  const { email } = req.body;
  const otpRecord = await forgotPasswordService(email);
  const otpExpiresAt = otpRecord.createdAt.getTime() + 60 * 1000;

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, { otpExpiresAt }, MESSAGES.AUTH.FORGOT_PASSWORD_SENT)
  );
});

export const verifyForgotPassword = asyncHandler(async (req: Request, res: Response) => {
  const { email, otp } = req.body;
  const { resetToken } = await verifyForgotPasswordOTP(email, otp);

  const isProduction = ENV.NODE_ENV === 'production';
  // Secure resetToken in an httpOnly cookie
  res.cookie('resetToken', resetToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    maxAge: 15 * 60 * 1000, // 15 mins
  });

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, MESSAGES.AUTH.RESET_OTP_VERIFIED)
  );
});

export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  const resetToken = req.cookies?.resetToken;
  if (!resetToken) {
    throw new ApiError(STATUS_CODES.UNAUTHORIZED, MESSAGES.AUTH.SESSION_EXPIRED);
  }

  const { password } = req.body;
  await resetPasswordService(resetToken, password);

  // Clear cookies (invalidates this resetToken session)
  clearCookies(res);

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, MESSAGES.AUTH.RESET_PASSWORD_SUCCESS)
  );
});

export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const oldRefreshToken = req.cookies?.refreshToken;
  if (!oldRefreshToken) {
    throw new ApiError(STATUS_CODES.UNAUTHORIZED, MESSAGES.AUTH.SESSION_EXPIRED);
  }

  const { accessToken, refreshToken } = await refreshAccessTokenService(oldRefreshToken);

  setTokenCookies(res, accessToken, refreshToken);

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, "Token refreshed successfully.")
  );
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  const userId = (req as any).user?._id || (req.cookies?.accessToken ? verifyAccessToken(req.cookies.accessToken).userId : null);

  if (userId) {
    await logoutUser(userId.toString());
  }

  clearCookies(res);

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, MESSAGES.AUTH.LOGOUT_SUCCESS)
  );
});

export const preRegisterSendEmailOtp = asyncHandler(async (req: Request, res: Response) => {
  const { email } = req.body;
  const emailLower = email.toLowerCase();

  // 1. Check if email is already in use
  const existingUser = await User.findOne({ email: emailLower, isDeleted: false });
  if (existingUser) {
    throw new ApiError(STATUS_CODES.CONFLICT, "This email address is already registered.");
  }

  // 2. Find or create PendingVerification record
  let pending = await PendingVerification.findOne({ email: emailLower });
  if (!pending) {
    pending = new PendingVerification({ email: emailLower });
  }

  // 3. Rate-limit check
  if (pending.emailOtpResends >= 5) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, "Maximum verification code resends exceeded.");
  }

  // 4. Reset attempts if a new code is being requested
  pending.emailOtpAttempts = 0;
  pending.emailOtpResends += 1;
  await pending.save();

  // 5. Send OTP
  const otpRecord = await createAndSendOTP(emailLower, 'register');
  const otpExpiresAt = otpRecord.createdAt.getTime() + 60 * 1000;

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, { otpExpiresAt }, "Verification code sent to your email.")
  );
});

export const preRegisterVerifyEmailOtp = asyncHandler(async (req: Request, res: Response) => {
  const { email, otp } = req.body;
  const emailLower = email.toLowerCase();

  let pending = await PendingVerification.findOne({ email: emailLower });
  if (!pending) {
    pending = new PendingVerification({ email: emailLower });
  }

  if (pending.emailOtpAttempts >= 5) {
    await PendingVerification.deleteOne({ email: emailLower });
    await OTP.deleteMany({ email: emailLower, purpose: 'register' });
    throw new ApiError(STATUS_CODES.BAD_REQUEST, "Maximum verification attempts exceeded. Please request a new verification code.");
  }

  try {
    await verifyOTP(emailLower, otp, 'register');

    // Reset counters and verify
    pending.emailOtpAttempts = 0;
    pending.isEmailVerified = true;
    await pending.save();

    res.status(STATUS_CODES.OK).json(
      new ApiResponse(STATUS_CODES.OK, null, "Email verified successfully.")
    );
  } catch (err: any) {
    pending.emailOtpAttempts += 1;
    await pending.save();

    if (pending.emailOtpAttempts >= 5) {
      await PendingVerification.deleteOne({ email: emailLower });
      await OTP.deleteMany({ email: emailLower, purpose: 'register' });
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "Maximum verification attempts exceeded. Please request a new verification code.");
    }
    throw err;
  }
});

export const preRegisterSendPhoneOtp = asyncHandler(async (req: Request, res: Response) => {
  const { email, phone, countryCode } = req.body;
  if (!email) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, "Please enter and verify your email address first.");
  }
  const emailLower = email.toLowerCase();

  // 1. Check if phone is already in use
  const existingUser = await User.findOne({ phone, countryCode, isDeleted: false });
  if (existingUser) {
    throw new ApiError(STATUS_CODES.CONFLICT, "This phone number is already registered.");
  }

  // 2. Find or create PendingVerification record
  let pending = await PendingVerification.findOne({ email: emailLower });
  if (!pending) {
    pending = new PendingVerification({ email: emailLower });
  }

  // 3. Rate-limit check
  if (pending.phoneOtpResends >= 5) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, "Maximum verification code resends exceeded.");
  }

  // 4. Update phone context
  pending.phone = phone;
  pending.countryCode = countryCode || '+91';
  pending.phoneOtpAttempts = 0;
  pending.phoneOtpResends += 1;
  await pending.save();

  // 5. Send OTP
  const otpRecord = await createAndSendPhoneOTP(phone, emailLower, 'phone_verify');
  const otpExpiresAt = otpRecord.createdAt.getTime() + 60 * 1000;

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, { otpExpiresAt }, "Verification code sent to your phone.")
  );
});

export const preRegisterVerifyPhoneOtp = asyncHandler(async (req: Request, res: Response) => {
  const { email, phone, otp } = req.body;
  if (!email) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, "Please enter and verify your email address first.");
  }
  const emailLower = email.toLowerCase();

  let pending = await PendingVerification.findOne({ email: emailLower });
  if (!pending) {
    pending = new PendingVerification({ email: emailLower });
  }

  if (pending.phoneOtpAttempts >= 5) {
    await PendingVerification.deleteOne({ email: emailLower });
    await OTP.deleteMany({ $or: [{ email: emailLower }, { phone }], purpose: 'phone_verify' });
    throw new ApiError(STATUS_CODES.BAD_REQUEST, "Maximum verification attempts exceeded. Please request a new verification code.");
  }

  try {
    await verifyPhoneOTP(phone, otp, 'phone_verify');

    // Reset counters and verify
    pending.phoneOtpAttempts = 0;
    pending.isPhoneVerified = true;
    await pending.save();

    res.status(STATUS_CODES.OK).json(
      new ApiResponse(STATUS_CODES.OK, null, "Phone verified successfully.")
    );
  } catch (err: any) {
    pending.phoneOtpAttempts += 1;
    await pending.save();

    if (pending.phoneOtpAttempts >= 5) {
      await PendingVerification.deleteOne({ email: emailLower });
      await OTP.deleteMany({ $or: [{ email: emailLower }, { phone }], purpose: 'phone_verify' });
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "Maximum verification attempts exceeded. Please request a new verification code.");
    }
    throw err;
  }
});

export const saveRegistrationProgress = asyncHandler(async (req: Request, res: Response) => {
  const { email } = req.body;
  if (!email) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, "Email address is required.");
  }
  const emailLower = email.toLowerCase();

  let pending = await PendingRegistration.findOne({ email: emailLower });
  if (!pending) {
    pending = new PendingRegistration({ email: emailLower });
  }

  const fields = [
    'phone', 'countryCode', 'firstName', 'lastName', 'gender',
    'dateOfBirth', 'preferredContactTime', 'country', 'state', 'city',
    'password', 'termsAccepted', 'newsletterSubscribed', 'consentGranted', 'consentTimestamp'
  ];

  fields.forEach(f => {
    if (req.body[f] !== undefined) {
      (pending as any)[f] = req.body[f];
    }
  });

  await pending.save();

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, "Progress saved successfully.")
  );
});

export const loadRegistrationProgress = asyncHandler(async (req: Request, res: Response) => {
  const email = req.query.email as string;
  if (!email) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, "Email address is required.");
  }
  const emailLower = email.toLowerCase();

  const pending = await PendingRegistration.findOne({ email: emailLower });
  if (!pending) {
    return res.status(STATUS_CODES.OK).json(
      new ApiResponse(STATUS_CODES.OK, null, "No progress found.")
    );
  }

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, pending, "Registration progress retrieved.")
  );
});






