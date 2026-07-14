import mongoose, { Schema, Document } from 'mongoose';

export interface IPendingVerification extends Document {
  email: string;
  phone: string;
  countryCode: string;
  emailOtp?: string;
  emailOtpExpiresAt?: Date;
  isEmailVerified: boolean;
  phoneOtp?: string;
  phoneOtpExpiresAt?: Date;
  isPhoneVerified: boolean;
  emailOtpAttempts: number;
  phoneOtpAttempts: number;
  emailOtpResends: number;
  phoneOtpResends: number;
  createdAt: Date;
  updatedAt: Date;
}

const PendingVerificationSchema: Schema = new Schema({
  email: { type: String, required: true, unique: true },
  phone: { type: String, default: '' },
  countryCode: { type: String, default: '+91' },
  emailOtp: { type: String },
  emailOtpExpiresAt: { type: Date },
  isEmailVerified: { type: Boolean, default: false },
  phoneOtp: { type: String },
  phoneOtpExpiresAt: { type: Date },
  isPhoneVerified: { type: Boolean, default: false },
  emailOtpAttempts: { type: Number, default: 0 },
  phoneOtpAttempts: { type: Number, default: 0 },
  emailOtpResends: { type: Number, default: 0 },
  phoneOtpResends: { type: Number, default: 0 },
}, { timestamps: true });

// TTL index to automatically clean up after 15 minutes if not completed
PendingVerificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 900 });

export const PendingVerification = mongoose.model<IPendingVerification>('PendingVerification', PendingVerificationSchema);
export default PendingVerification;
