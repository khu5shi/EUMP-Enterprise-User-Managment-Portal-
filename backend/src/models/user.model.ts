import mongoose, { Schema, Document } from 'mongoose';
import bcrypt from 'bcrypt';

export interface IUser extends Document {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  countryCode: string;
  gender: 'male' | 'female' | 'other';
  dateOfBirth: Date;
  preferredContactTime: string;
  country: string;
  state: string;
  city: string;
  password?: string;
  profilePicture: string;
  profilePicturePublicId: string;
  isVerified: boolean; // representing Email verification
  isPhoneVerified: boolean;
  phoneVerified: boolean;
  profileCompleted: boolean;
  role: 'admin' | 'employee';
  employeeStatus: 'invited' | 'pending_profile' | 'pending_verification' | 'active' | 'temporary_blocked' | 'permanent_blocked';
  employeeId?: string;
  tempPasswordChanged: boolean;
  emailOtpResends: number;
  phoneOtpResends: number;
  isDeleted: boolean;
  deletedAt?: Date;
  termsAccepted: boolean;
  consentGranted: boolean;
  consentTimestamp?: Date;
  newsletterSubscribed: boolean;
  refreshToken: string | null;
  comparePassword(candidatePassword: string): Promise<boolean>;
}

const isFieldRequired = function (this: any) {
  return this.role === 'admin' || (this.employeeStatus !== 'invited' && this.employeeStatus !== 'pending_profile');
};

const userSchema = new Schema<IUser>({
  firstName: { type: String, required: isFieldRequired, trim: true, maxlength: 100 },
  lastName: { type: String, required: isFieldRequired, trim: true, maxlength: 100 },
  email: { type: String, required: true, lowercase: true, trim: true, index: true, maxlength: 254 },
  phone: { type: String, required: isFieldRequired, trim: true },
  countryCode: { type: String, required: isFieldRequired, trim: true },
  gender: { type: String, required: isFieldRequired, enum: ['male', 'female', 'other'] },
  dateOfBirth: { type: Date, required: isFieldRequired },
  preferredContactTime: { type: String, required: isFieldRequired },
  country: { type: String, required: isFieldRequired, trim: true },
  state: { type: String, required: isFieldRequired, trim: true },
  city: { type: String, required: isFieldRequired, trim: true },
  password: { type: String, required: true, select: false },
  profilePicture: { type: String, default: '' },
  profilePicturePublicId: { type: String, default: '' },
  isVerified: { type: Boolean, default: false },
  isPhoneVerified: { type: Boolean, default: false },
  phoneVerified: { type: Boolean, default: false },
  profileCompleted: { type: Boolean, default: false },
  role: { type: String, enum: ['admin', 'employee'], default: 'employee' },
  employeeStatus: { type: String, enum: ['invited', 'pending_profile', 'pending_verification', 'active', 'temporary_blocked', 'permanent_blocked'], default: 'active' },
  employeeId: { type: String, unique: true, sparse: true },
  tempPasswordChanged: { type: Boolean, default: false },
  emailOtpResends: { type: Number, default: 0 },
  phoneOtpResends: { type: Number, default: 0 },
  isDeleted: { type: Boolean, default: false },
  deletedAt: { type: Date },
  termsAccepted: { type: Boolean, required: isFieldRequired },
  consentGranted: { type: Boolean, default: false },
  consentTimestamp: { type: Date },
  newsletterSubscribed: { type: Boolean, default: false },
  refreshToken: { type: String, default: null, select: false },
}, { timestamps: true });

// Enforce unique email ONLY among active users (isDeleted: false) for DPDP compliance and re-registrations
userSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { isDeleted: false } });

userSchema.pre<IUser>('save', async function (next) {
  if (this.firstName) {
    const trimmed = this.firstName.trim();
    this.firstName = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
  }
  this.phoneVerified = this.isPhoneVerified;
  if (this.role === 'admin') {
    this.profileCompleted = true;
  }
  if (this.role === 'employee' && this.termsAccepted === undefined) {
    this.termsAccepted = true;
  }
  if (!this.isModified('password')) return next();
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password!, salt);
    next();
  } catch (error: any) {
    next(error);
  }
});

userSchema.methods.comparePassword = async function (candidatePassword: string): Promise<boolean> {
  // Since password field is select: false, we need to handle case where it might not be populated
  return bcrypt.compare(candidatePassword, this.password || '');
};

export const User = mongoose.model<IUser>('User', userSchema);
export default User;
