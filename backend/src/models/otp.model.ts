import mongoose, { Schema, Document } from 'mongoose';
import bcrypt from 'bcrypt';

export interface IOTP extends Document {
  email?: string;
  phone?: string;
  otp: string;
  purpose: 'register' | 'forgot_password' | 'phone_verify' | 'email_change_verify_phone' | 'email_change_verify_new_email' | 'phone_change_verify_email' | 'phone_change_verify_new_phone';
  attempts: number;
  createdAt: Date;
  compareOTP(candidateOTP: string): Promise<boolean>;
}

const otpSchema = new Schema<IOTP>({
  email: { type: String, index: true },
  phone: { type: String, index: true },
  otp: { type: String, required: true },
  purpose: { type: String, required: true, enum: ['register', 'forgot_password', 'phone_verify', 'email_change_verify_phone', 'email_change_verify_new_email', 'phone_change_verify_email', 'phone_change_verify_new_phone'] },
  attempts: { type: Number, default: 0 },
  createdAt: { type: Date, required: true, default: Date.now, expires: 60 }, // 1 minute TTL (60 seconds)
}, { timestamps: true });

otpSchema.pre<IOTP>('save', async function (next) {
  if (!this.isModified('otp')) return next();
  try {
    const salt = await bcrypt.genSalt(10);
    this.otp = await bcrypt.hash(this.otp, salt);
    next();
  } catch (error: any) {
    next(error);
  }
});

otpSchema.methods.compareOTP = async function (candidateOTP: string): Promise<boolean> {
  return bcrypt.compare(candidateOTP, this.otp);
};

export const OTP = mongoose.model<IOTP>('OTP', otpSchema);
export default OTP;
