import crypto from 'crypto';
import { OTP } from '../models/otp.model';
import { sendOTPEmail } from './mail.service';
import { sendSMSOTP, verifyTwilioOTP } from './sms.service';
import { ApiError } from '../utils/apiError';
import { STATUS_CODES } from '../constants/statusCodes';
import { MESSAGES } from '../constants/messages';
import { User } from '../models/user.model';
import { logAction } from './audit.service';
import { logger } from '../utils/logger';

const logFailedOtpAttempt = async (
  account: { email?: string; phone?: string },
  purpose: string
): Promise<void> => {
  try {
    const user = account.email
      ? await User.findOne({ email: account.email.toLowerCase(), isDeleted: false })
      : await User.findOne({ phone: account.phone, isDeleted: false });

    if (user) {
      await logAction(user._id.toString(), user.email, 'OTP_FAILED', undefined, undefined, { purpose });
    }
  } catch (error) {
    logger.error('Failed to resolve account for failed OTP audit event.', error);
  }
};

export const generateOTP = (): string => {
  // Returns a cryptographically secure 6-digit numeric OTP
  return crypto.randomInt(100000, 999999).toString();
};

export const createAndSendOTP = async (email: string, purpose: any): Promise<any> => {
  const emailLower = email.toLowerCase();
  // 1. Clear any existing OTP for this email and purpose first
  await OTP.deleteMany({ email: emailLower, purpose });

  // 2. Generate new OTP
  const rawOTP = generateOTP();

  // 3. Save to database (pre-save hook hashes it)
  const otpRecord = await OTP.create({
    email: emailLower,
    otp: rawOTP,
    purpose,
  });

  // 4. Send email
  await sendOTPEmail(emailLower, rawOTP, purpose);

  return otpRecord;
};

export const createAndSendPhoneOTP = async (phone: string, email: string, purpose: any): Promise<any> => {
  const emailLower = email.toLowerCase();
  // 1. Clear any existing OTP for this email/phone and purpose first
  await OTP.deleteMany({ $or: [{ email: emailLower }, { phone }], purpose });

  // 2. Generate new OTP
  const rawOTP = generateOTP();

  // 3. Save to database (pre-save hook hashes it)
  const otpRecord = await OTP.create({
    email: emailLower,
    phone,
    otp: rawOTP,
    purpose,
  });

  // 4. Send SMS
  await sendSMSOTP(phone, rawOTP);

  return otpRecord;
};

export const verifyOTP = async (email: string, rawOTP: string, purpose: any): Promise<boolean> => {
  const emailLower = email.toLowerCase();
  const otpRecord = await OTP.findOne({ email: emailLower, purpose });

  if (!otpRecord || (Date.now() - new Date(otpRecord.createdAt).getTime() > 60 * 1000)) {
    await logFailedOtpAttempt({ email: emailLower }, purpose);
    if (otpRecord) {
      await OTP.findByIdAndDelete(otpRecord._id);
    }
    throw new ApiError(STATUS_CODES.BAD_REQUEST, MESSAGES.AUTH.OTP_EXPIRED);
  }

  const isMatch = await otpRecord.compareOTP(rawOTP);

  if (!isMatch) {
    await logFailedOtpAttempt({ email: emailLower }, purpose);
    otpRecord.attempts += 1;

    if (otpRecord.attempts >= 5) {
      await OTP.findByIdAndDelete(otpRecord._id);
      throw new ApiError(STATUS_CODES.BAD_REQUEST, MESSAGES.AUTH.OTP_MAX_ATTEMPTS);
    }

    await otpRecord.save();
    throw new ApiError(STATUS_CODES.BAD_REQUEST, MESSAGES.AUTH.OTP_INVALID);
  }

  // OTP verified successfully, remove it to prevent reuse
  await OTP.findByIdAndDelete(otpRecord._id);
  return true;
};

export const verifyPhoneOTP = async (phone: string, rawOTP: string, purpose: any): Promise<boolean> => {
  // Try Twilio Verify API check first
  const isTwilioVerified = await verifyTwilioOTP(phone, rawOTP);
  if (isTwilioVerified) {
    await OTP.deleteMany({ phone, purpose });
    return true;
  }

  const otpRecord = await OTP.findOne({ phone, purpose });

  if (!otpRecord) {
    await logFailedOtpAttempt({ phone }, purpose);
    throw new ApiError(STATUS_CODES.BAD_REQUEST, MESSAGES.AUTH.OTP_EXPIRED);
  }

  const isMatch = await otpRecord.compareOTP(rawOTP);

  if (!isMatch) {
    await logFailedOtpAttempt({ phone }, purpose);
    otpRecord.attempts += 1;

    if (otpRecord.attempts >= 5) {
      await OTP.findByIdAndDelete(otpRecord._id);
      throw new ApiError(STATUS_CODES.BAD_REQUEST, MESSAGES.AUTH.OTP_MAX_ATTEMPTS);
    }

    await otpRecord.save();
    throw new ApiError(STATUS_CODES.BAD_REQUEST, MESSAGES.AUTH.OTP_INVALID);
  }

  // OTP verified successfully, remove it to prevent reuse
  await OTP.findByIdAndDelete(otpRecord._id);
  return true;
};
