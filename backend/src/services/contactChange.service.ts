import { User } from '../models/user.model';
import { ApiError } from '../utils/apiError';
import { STATUS_CODES } from '../constants/statusCodes';
import { createAndSendOTP, createAndSendPhoneOTP, verifyOTP, verifyPhoneOTP } from './otp.service';
import { sendEmailChangedNotification, sendPhoneChangedNotification, sendPhoneVerifiedConfirmationEmail } from './mail.service';
import { logAction } from './audit.service';
import { sendSMSOTP } from './sms.service';

// --- Email Change Flow ---

export const sendPhoneOTPForEmailChangeService = async (userId: string): Promise<any> => {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, "User not found.");
  }
  
  if (user.phoneOtpResends >= 5) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, "Maximum resend attempts reached for phone verification.");
  }

  user.phoneOtpResends += 1;
  await user.save();

  const otpRecord = await createAndSendPhoneOTP(user.phone, user.email, 'email_change_verify_phone');
  return otpRecord;
};

export const verifyPhoneBeforeEmailChangeService = async (userId: string, otp: string): Promise<boolean> => {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, "User not found.");
  }

  await verifyPhoneOTP(user.phone, otp, 'email_change_verify_phone');
  
  user.phoneOtpResends = 0; // reset counter on success
  await user.save();
  return true;
};

export const requestEmailChangeService = async (
  userId: string,
  newEmail: string
): Promise<any> => {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, "User not found.");
  }

  const newEmailLower = newEmail.toLowerCase();
  if (user.email === newEmailLower) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, "New email cannot be the same as the current email.");
  }

  const existingUser = await User.findOne({ email: newEmailLower });
  if (existingUser) {
    throw new ApiError(STATUS_CODES.CONFLICT, "This email address is already registered.");
  }

  if (user.emailOtpResends >= 5) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, "Maximum resend attempts reached for email verification.");
  }

  user.emailOtpResends += 1;
  await user.save();

  // Send verification OTP to the new email address
  const otpRecord = await createAndSendOTP(newEmailLower, 'email_change_verify_new_email');
  return otpRecord;
};

export const confirmEmailChangeService = async (
  userId: string,
  newEmail: string,
  otp: string
): Promise<void> => {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, "User not found.");
  }

  const newEmailLower = newEmail.toLowerCase();
  const oldEmail = user.email;

  const existingUser = await User.findOne({ email: newEmailLower });
  if (existingUser) {
    throw new ApiError(STATUS_CODES.CONFLICT, "This email address is already registered.");
  }

  // Verify OTP on new email address
  await verifyOTP(newEmailLower, otp, 'email_change_verify_new_email');

  user.email = newEmailLower;
  user.emailOtpResends = 0;
  user.phoneOtpResends = 0;
  await user.save();

  // Send email alerts to BOTH addresses
  await sendEmailChangedNotification(oldEmail, newEmailLower);

  // Log audit log
  await logAction(
    userId,
    newEmailLower,
    'EMPLOYEE_UPDATED',
    userId,
    newEmailLower,
    { emailChangedFrom: oldEmail, emailChangedTo: newEmailLower }
  );
};

// --- Phone Change Flow ---

export const sendEmailOTPForPhoneChangeService = async (userId: string): Promise<any> => {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, "User not found.");
  }

  if (user.emailOtpResends >= 5) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, "Maximum resend attempts reached for email verification.");
  }

  user.emailOtpResends += 1;
  await user.save();

  const otpRecord = await createAndSendOTP(user.email, 'phone_change_verify_email');
  return otpRecord;
};

export const verifyEmailBeforePhoneChangeService = async (userId: string, otp: string): Promise<boolean> => {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, "User not found.");
  }

  await verifyOTP(user.email, otp, 'phone_change_verify_email');
  
  user.emailOtpResends = 0; // reset counter on success
  await user.save();
  return true;
};

export const requestPhoneChangeService = async (
  userId: string,
  newPhone: string
): Promise<any> => {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, "User not found.");
  }

  if (user.phone === newPhone) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, "New phone number cannot be the same as the current phone number.");
  }

  if (user.phoneOtpResends >= 5) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, "Maximum resend attempts reached for phone verification.");
  }

  user.phoneOtpResends += 1;
  await user.save();

  // Send 2Factor SMS OTP to new phone number
  const otpRecord = await createAndSendPhoneOTP(newPhone, user.email, 'phone_change_verify_new_phone');
  return otpRecord;
};

export const confirmPhoneChangeService = async (
  userId: string,
  newPhone: string,
  newCountryCode: string,
  otp: string
): Promise<void> => {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, "User not found.");
  }

  const oldPhone = user.phone;

  // Verify SMS OTP on new phone
  await verifyPhoneOTP(newPhone, otp, 'phone_change_verify_new_phone');

  user.phone = newPhone;
  user.countryCode = newCountryCode;
  user.isPhoneVerified = true; // Mark as verified immediately since they completed OTP verification
  user.emailOtpResends = 0;
  user.phoneOtpResends = 0;
  await user.save();

  // Send SMS confirmation to new phone
  try {
    await sendSMSOTP(newPhone, "Your phone number has been updated successfully on EUMP.");
  } catch (err) {
    console.error("Failed to send phone changed SMS confirmation", err);
  }

  // Send email alert to old/registered email
  await sendPhoneChangedNotification(user.email, newPhone);

  // Log audit log
  await logAction(
    userId,
    user.email,
    'EMPLOYEE_UPDATED',
    userId,
    user.email,
    { phoneChangedFrom: oldPhone, phoneChangedTo: newPhone }
  );
};
