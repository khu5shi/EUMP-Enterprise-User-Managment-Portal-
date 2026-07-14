import mongoose, { Schema, Document } from 'mongoose';

export interface IAuditLog extends Document {
  actorId: mongoose.Types.ObjectId;
  actorEmail: string;
  action: string;
  targetId?: mongoose.Types.ObjectId;
  targetEmail?: string;
  metadata?: any;
  timestamp: Date;
}

const auditLogSchema = new Schema<IAuditLog>({
  actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  actorEmail: { type: String, required: true, trim: true },
  action: { type: String, required: true, index: true },
  targetId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
  targetEmail: { type: String, trim: true },
  metadata: { type: Schema.Types.Mixed },
  timestamp: { type: Date, default: Date.now, required: true },
}, { timestamps: { createdAt: 'timestamp', updatedAt: false } });

export const AuditLog = mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
export default AuditLog;
