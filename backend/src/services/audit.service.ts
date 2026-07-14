import { AuditLog } from '../models/auditLog.model';

export const logAction = async (
  actorId: string,
  actorEmail: string,
  action: string,
  targetId?: string,
  targetEmail?: string,
  metadata?: any
) => {
  try {
    await AuditLog.create({
      actorId,
      actorEmail,
      action,
      targetId,
      targetEmail,
      metadata,
    });
  } catch (error) {
    console.error("Failed to write audit log:", error);
  }
};
