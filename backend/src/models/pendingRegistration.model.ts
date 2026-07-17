import mongoose, { Schema, Document } from 'mongoose';

export interface IPendingRegistration extends Document {
  email: string;
  phone?: string;
  countryCode?: string;
  firstName?: string;
  lastName?: string;
  gender?: string;
  dateOfBirth?: Date;
  preferredContactTime?: string;
  country?: string;
  state?: string;
  city?: string;
  password?: string;
  termsAccepted?: boolean;
  newsletterSubscribed?: boolean;
  consentGranted?: boolean;
  consentTimestamp?: Date;
  createdAt: Date;
}

const pendingRegistrationSchema = new Schema<IPendingRegistration>({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  phone: { type: String, default: '' },
  countryCode: { type: String, default: '+91' },
  firstName: { type: String, default: '' },
  lastName: { type: String, default: '' },
  gender: { type: String, default: '' },
  dateOfBirth: { type: Date },
  preferredContactTime: { type: String, default: '' },
  country: { type: String, default: '' },
  state: { type: String, default: '' },
  city: { type: String, default: '' },
  password: { type: String, default: '' },
  termsAccepted: { type: Boolean, default: false },
  newsletterSubscribed: { type: Boolean, default: false },
  consentGranted: { type: Boolean, default: false },
  consentTimestamp: { type: Date },
  createdAt: { type: Date, required: true, default: Date.now, expires: 900 } // 15 minutes TTL
}, { timestamps: true });

export const PendingRegistration = mongoose.model<IPendingRegistration>('PendingRegistration', pendingRegistrationSchema);
export default PendingRegistration;
