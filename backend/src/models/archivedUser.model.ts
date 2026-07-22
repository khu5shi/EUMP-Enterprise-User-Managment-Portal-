import mongoose, { Schema, Document } from 'mongoose';

export interface IArchivedPersonalData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  countryCode: string;
  gender: string;
  dateOfBirth?: Date;
  country?: string;
  state?: string;
  city?: string;
  profilePicturePublicId?: string;
  consentGranted: boolean;
  consentTimestamp?: Date;
}

export interface IArchivedUser extends Document {
  originalUserId: mongoose.Types.ObjectId;
  anonymizedEmailHandle: string;
  role: 'admin' | 'employee';
  deletionReason: string;
  deletedBy: mongoose.Types.ObjectId;
  dpdpConsentWithdrawn: boolean;
  dpdpWithdrawalTimestamp: Date;
  retentionReason: string;
  personalDataSnapshot: IArchivedPersonalData;
  totalTasksAssigned: number;
  totalProjectsInvolved: number;
  archivedAt: Date;
}

const archivedUserSchema = new Schema<IArchivedUser>(
  {
    originalUserId: { type: Schema.Types.ObjectId, required: true, index: true },
    anonymizedEmailHandle: { type: String, required: true, index: true },
    role: { type: String, required: true, enum: ['admin', 'employee'] },
    deletionReason: { type: String, default: 'User Self-Deletion Request' },
    deletedBy: { type: Schema.Types.ObjectId, required: true },

    // DPDP 2023 Statutory Compliance Metadata
    dpdpConsentWithdrawn: { type: Boolean, default: true },
    dpdpWithdrawalTimestamp: { type: Date, default: Date.now },
    retentionReason: {
      type: String,
      default: 'Section 8(7) DPDP Act 2023 — Statutory Audit Retention',
    },

    // Personal Identifiable Information (PII) Snapshot (Isolated from active queries)
    personalDataSnapshot: {
      firstName: { type: String, required: true },
      lastName: { type: String, required: true },
      email: { type: String, required: true },
      phone: { type: String, default: '' },
      countryCode: { type: String, default: '' },
      gender: { type: String, default: '' },
      dateOfBirth: { type: Date },
      country: { type: String, default: '' },
      state: { type: String, default: '' },
      city: { type: String, default: '' },
      profilePicturePublicId: { type: String, default: '' },
      consentGranted: { type: Boolean, default: false },
      consentTimestamp: { type: Date },
    },

    totalTasksAssigned: { type: Number, default: 0 },
    totalProjectsInvolved: { type: Number, default: 0 },

    // Automatic TTL Index: 90 days retention (7,776,000 seconds)
    archivedAt: {
      type: Date,
      default: Date.now,
      expires: 90 * 24 * 60 * 60,
    },
  },
  { timestamps: true }
);

export const ArchivedUser = mongoose.model<IArchivedUser>('ArchivedUser', archivedUserSchema);
export default ArchivedUser;
