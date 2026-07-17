import mongoose, { Schema, Document } from 'mongoose';

export interface IArchivedUser extends Document {
  userId: mongoose.Types.ObjectId;
  role: 'admin' | 'employee';
  payload: any;
  archivedAt: Date;
}

const archivedUserSchema = new Schema<IArchivedUser>({
  userId: { type: Schema.Types.ObjectId, required: true },
  role: { type: String, required: true, enum: ['admin', 'employee'] },
  payload: { type: Schema.Types.Mixed, required: true },
  archivedAt: { type: Date, required: true, default: Date.now, expires: 90 * 24 * 60 * 60 } // 3 months TTL (90 days)
}, { timestamps: true });

export const ArchivedUser = mongoose.model<IArchivedUser>('ArchivedUser', archivedUserSchema);
export default ArchivedUser;
