import { logger } from '../utils/logger';
import twilio from 'twilio';
import { User } from '../models/user.model';
import { PendingVerification } from '../models/pendingVerification.model';

const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID || '';
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN || '';
const TWILIO_PHONE_NUMBER = process.env.TWILIO_PHONE_NUMBER || '';
const TWILIO_VERIFY_SERVICE_SID = process.env.TWILIO_VERIFY_SERVICE_SID || '';

let client: any = null;
if (TWILIO_ACCOUNT_SID && TWILIO_AUTH_TOKEN) {
  client = twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN);
}

const getFullPhoneNumber = async (phone: string): Promise<string> => {
  if (phone.startsWith('+')) return phone;
  
  // Find in User
  const user = await User.findOne({ phone, isDeleted: false });
  if (user && user.countryCode) {
    return `${user.countryCode}${phone}`;
  }

  // Find in PendingVerification
  const pending = await PendingVerification.findOne({ phone });
  if (pending && pending.countryCode) {
    return `${pending.countryCode}${phone}`;
  }

  // Fallback to default India prefix
  return `+91${phone}`;
};

export const sendSMSOTP = async (phone: string, otp: string): Promise<void> => {
  const fullPhone = await getFullPhoneNumber(phone);

  if (!client) {
    logger.warn(`[MOCK SMS] Phone: ${fullPhone} | OTP: ${otp}`);
    console.log("------------------- MOCK SMS START -------------------");
    console.log(`To Phone: ${fullPhone}`);
    console.log(`Message: Your EUMP verification code is ${otp}. Valid for 5 minutes.`);
    console.log("-------------------- MOCK SMS END --------------------");
    return;
  }

  try {
    if (TWILIO_VERIFY_SERVICE_SID) {
      await client.verify.v2.services(TWILIO_VERIFY_SERVICE_SID)
        .verifications
        .create({ to: fullPhone, channel: 'sms' });
      logger.info(`Twilio Verify OTP request successfully sent to ${fullPhone}`);
    } else {
      if (!TWILIO_PHONE_NUMBER) {
        throw new Error('TWILIO_PHONE_NUMBER is required when TWILIO_VERIFY_SERVICE_SID is not set.');
      }
      await client.messages.create({
        body: `Your EUMP verification code is ${otp}. Valid for 5 minutes.`,
        from: TWILIO_PHONE_NUMBER,
        to: fullPhone,
      });
      logger.info(`Twilio Standard SMS OTP successfully sent to ${fullPhone}`);
    }
  } catch (error) {
    logger.error(`Failed to send Twilio SMS to ${fullPhone}:`, error);
    throw error;
  }
};

export const verifyTwilioOTP = async (phone: string, code: string): Promise<boolean> => {
  if (!client || !TWILIO_VERIFY_SERVICE_SID) {
    return false;
  }
  try {
    const fullPhone = await getFullPhoneNumber(phone);
    const verificationCheck = await client.verify.v2.services(TWILIO_VERIFY_SERVICE_SID)
      .verificationChecks
      .create({ to: fullPhone, code });
    
    return verificationCheck.status === 'approved';
  } catch (error) {
    logger.error(`Twilio Verify check failed for ${phone}:`, error);
    return false;
  }
};
