import { Request, Response } from 'express';
import { ApiResponse } from '../utils/apiResponse';
import { ApiError } from '../utils/apiError';
import { STATUS_CODES } from '../constants/statusCodes';
import { asyncHandler } from '../utils/asyncHandler';
import {
  sendPhoneOTPForEmailChangeService,
  verifyPhoneBeforeEmailChangeService,
  requestEmailChangeService,
  confirmEmailChangeService,
  sendEmailOTPForPhoneChangeService,
  verifyEmailBeforePhoneChangeService,
  requestPhoneChangeService,
  confirmPhoneChangeService
} from '../services/contactChange.service';
import { z } from 'zod';

const verifyOtpInputSchema = z.object({
  otp: z.string().regex(/^\d{6}$/, "OTP must be exactly 6 digits."),
});

const requestEmailSchema = z.object({
  email: z.string().email("Please enter a valid email address."),
});

const confirmEmailSchema = z.object({
  email: z.string().email("Please enter a valid email address."),
  otp: z.string().regex(/^\d{6}$/, "OTP must be exactly 6 digits."),
});

const requestPhoneSchema = z.object({
  phone: z.string().regex(/^[1-9]\d{9}$/, "Please enter a valid 10-digit phone number."),
});

const confirmPhoneSchema = z.object({
  phone: z.string().regex(/^[1-9]\d{9}$/, "Please enter a valid 10-digit phone number."),
  countryCode: z.string().min(1, "Country code is required."),
  otp: z.string().regex(/^\d{6}$/, "OTP must be exactly 6 digits."),
});

// --- Email Change Controllers ---

export const sendPhoneOTPForEmailChange = asyncHandler(async (req: Request, res: Response) => {
  const userId = (req as any).user._id;
  const otpRecord = await sendPhoneOTPForEmailChangeService(userId.toString());
  const otpExpiresAt = otpRecord.createdAt.getTime() + 60 * 1000;

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, { otpExpiresAt }, "Verification code sent to your registered phone number.")
  );
});

export const verifyPhoneBeforeEmailChange = asyncHandler(async (req: Request, res: Response) => {
  const parsed = verifyOtpInputSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, parsed.error.errors[0].message);
  }

  const userId = (req as any).user._id;
  await verifyPhoneBeforeEmailChangeService(userId.toString(), parsed.data.otp);

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, "Phone verification successful. You can now enter your new email.")
  );
});

export const requestEmailChange = asyncHandler(async (req: Request, res: Response) => {
  const parsed = requestEmailSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, parsed.error.errors[0].message);
  }

  const userId = (req as any).user._id;
  const otpRecord = await requestEmailChangeService(userId.toString(), parsed.data.email);
  const otpExpiresAt = otpRecord.createdAt.getTime() + 60 * 1000;

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, { otpExpiresAt }, "Verification code sent to your new email address.")
  );
});

export const confirmEmailChange = asyncHandler(async (req: Request, res: Response) => {
  const parsed = confirmEmailSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, parsed.error.errors[0].message);
  }

  const userId = (req as any).user._id;
  await confirmEmailChangeService(userId.toString(), parsed.data.email, parsed.data.otp);

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, "Email address updated successfully.")
  );
});

// --- Phone Change Controllers ---

export const sendEmailOTPForPhoneChange = asyncHandler(async (req: Request, res: Response) => {
  const userId = (req as any).user._id;
  const otpRecord = await sendEmailOTPForPhoneChangeService(userId.toString());
  const otpExpiresAt = otpRecord.createdAt.getTime() + 60 * 1000;

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, { otpExpiresAt }, "Verification code sent to your registered email address.")
  );
});

export const verifyEmailBeforePhoneChange = asyncHandler(async (req: Request, res: Response) => {
  const parsed = verifyOtpInputSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, parsed.error.errors[0].message);
  }

  const userId = (req as any).user._id;
  await verifyEmailBeforePhoneChangeService(userId.toString(), parsed.data.otp);

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, "Email verification successful. You can now enter your new phone number.")
  );
});

export const requestPhoneChange = asyncHandler(async (req: Request, res: Response) => {
  const parsed = requestPhoneSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, parsed.error.errors[0].message);
  }

  const userId = (req as any).user._id;
  const otpRecord = await requestPhoneChangeService(userId.toString(), parsed.data.phone);
  const otpExpiresAt = otpRecord.createdAt.getTime() + 60 * 1000;

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, { otpExpiresAt }, "Verification code sent to your new phone number via SMS.")
  );
});

export const confirmPhoneChange = asyncHandler(async (req: Request, res: Response) => {
  const parsed = confirmPhoneSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, parsed.error.errors[0].message);
  }

  const userId = (req as any).user._id;
  await confirmPhoneChangeService(
    userId.toString(),
    parsed.data.phone,
    parsed.data.countryCode,
    parsed.data.otp
  );

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, "Phone number updated successfully.")
  );
});
