import { AuditLog } from '../models/auditLog.model';
import { User } from '../models/user.model';
import { AUDIT_MONITOR_CONFIG } from '../config/auditMonitor.config';

export type AuditSeverity = 'low' | 'medium' | 'high';

export interface AuditMonitorEvent {
  id?: string;
  actorId?: string;
  actorRole?: string;
  action?: string;
  timestamp?: Date | string;
}

export interface AuditMonitorFlag {
  ruleName: string;
  severity: AuditSeverity;
  timestamp: Date;
  actorId: string;
  actionType: string;
  count: number;
}

interface NormalizedAuditEvent {
  id?: string;
  actorId: string;
  actorRole?: string;
  action: string;
  timestamp: Date;
}

const normalizeEvent = (event: AuditMonitorEvent): NormalizedAuditEvent | null => {
  if (!event.actorId || !event.action || !event.timestamp) {
    return null;
  }

  const timestamp = event.timestamp instanceof Date
    ? event.timestamp
    : new Date(event.timestamp);

  if (!Number.isFinite(timestamp.getTime())) {
    return null;
  }

  return {
    id: event.id,
    actorId: event.actorId,
    actorRole: event.actorRole,
    action: event.action,
    timestamp,
  };
};

const uniqueEvents = (events: readonly AuditMonitorEvent[]): NormalizedAuditEvent[] => {
  const seenIds = new Set<string>();
  const normalized: NormalizedAuditEvent[] = [];

  for (const event of events) {
    const parsed = normalizeEvent(event);
    if (!parsed) {
      continue;
    }

    if (parsed.id) {
      if (seenIds.has(parsed.id)) {
        continue;
      }
      seenIds.add(parsed.id);
    }

    normalized.push(parsed);
  }

  return normalized.sort((left, right) =>
    left.timestamp.getTime() - right.timestamp.getTime()
    || (left.id || '').localeCompare(right.id || '')
  );
};

const getPeakCount = (
  events: readonly NormalizedAuditEvent[],
  windowMs: number
): { count: number; timestamp: Date } => {
  let start = 0;
  let peakCount = 0;
  let peakTimestamp = events[0].timestamp;

  for (let end = 0; end < events.length; end += 1) {
    while (events[end].timestamp.getTime() - events[start].timestamp.getTime() > windowMs) {
      start += 1;
    }

    const count = end - start + 1;
    if (count > peakCount) {
      peakCount = count;
      peakTimestamp = events[end].timestamp;
    }
  }

  return { count: peakCount, timestamp: peakTimestamp };
};

const detectThresholdFlags = (
  events: readonly NormalizedAuditEvent[],
  actions: readonly string[],
  ruleName: string,
  severity: AuditSeverity,
  threshold: number,
  windowMs: number,
  adminOnly = false
): AuditMonitorFlag[] => {
  const groups = new Map<string, NormalizedAuditEvent[]>();

  for (const event of events) {
    if (!actions.includes(event.action) || (adminOnly && event.actorRole !== 'admin')) {
      continue;
    }

    const key = `${event.actorId}\u0000${event.action}`;
    const group = groups.get(key) || [];
    group.push(event);
    groups.set(key, group);
  }

  const flags: AuditMonitorFlag[] = [];
  for (const group of groups.values()) {
    const peak = getPeakCount(group, windowMs);
    if (peak.count >= threshold) {
      flags.push({
        ruleName,
        severity,
        timestamp: peak.timestamp,
        actorId: group[0].actorId,
        actionType: group[0].action,
        count: peak.count,
      });
    }
  }

  return flags;
};

const detectFailedAuthenticationFlags = (
  events: readonly NormalizedAuditEvent[]
): AuditMonitorFlag[] =>
  detectThresholdFlags(
    events,
    AUDIT_MONITOR_CONFIG.failedAuthentication.actions,
    AUDIT_MONITOR_CONFIG.failedAuthentication.ruleName,
    AUDIT_MONITOR_CONFIG.failedAuthentication.severity,
    AUDIT_MONITOR_CONFIG.failedAuthentication.threshold,
    AUDIT_MONITOR_CONFIG.failedAuthentication.windowMs
  );

const detectEmployeeDeletionFlags = (
  events: readonly NormalizedAuditEvent[]
): AuditMonitorFlag[] =>
  detectThresholdFlags(
    events,
    [AUDIT_MONITOR_CONFIG.employeeDeletions.action],
    AUDIT_MONITOR_CONFIG.employeeDeletions.ruleName,
    AUDIT_MONITOR_CONFIG.employeeDeletions.severity,
    AUDIT_MONITOR_CONFIG.employeeDeletions.threshold,
    AUDIT_MONITOR_CONFIG.employeeDeletions.windowMs,
    true
  );

const getMinutesInWorkingTimeZone = (timestamp: Date): number => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: AUDIT_MONITOR_CONFIG.workingHours.timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(timestamp);
  const hour = Number(parts.find((part) => part.type === 'hour')?.value);
  const minute = Number(parts.find((part) => part.type === 'minute')?.value);
  return hour * 60 + minute;
};

const isOutsideWorkingHours = (timestamp: Date): boolean => {
  const start = AUDIT_MONITOR_CONFIG.workingHours.start.split(':').map(Number);
  const end = AUDIT_MONITOR_CONFIG.workingHours.end.split(':').map(Number);
  const startMinutes = start[0] * 60 + start[1];
  const endMinutes = end[0] * 60 + end[1];
  const currentMinutes = getMinutesInWorkingTimeZone(timestamp);

  if (startMinutes === endMinutes) {
    return false;
  }
  if (startMinutes < endMinutes) {
    return currentMinutes < startMinutes || currentMinutes >= endMinutes;
  }
  return currentMinutes < startMinutes && currentMinutes >= endMinutes;
};

const detectAfterHoursFlags = (
  events: readonly NormalizedAuditEvent[]
): AuditMonitorFlag[] =>
  events
    .filter((event) =>
      event.actorRole === 'admin'
      && AUDIT_MONITOR_CONFIG.afterHours.actions.some((action) => action === event.action)
      && isOutsideWorkingHours(event.timestamp)
    )
    .map((event) => ({
      ruleName: AUDIT_MONITOR_CONFIG.afterHours.ruleName,
      severity: AUDIT_MONITOR_CONFIG.afterHours.severity,
      timestamp: event.timestamp,
      actorId: event.actorId,
      actionType: event.action,
      count: 1,
    }));

export const analyzeAuditEvents = (
  events: readonly AuditMonitorEvent[]
): AuditMonitorFlag[] => {
  const normalized = uniqueEvents(events);
  const flags = [
    ...detectFailedAuthenticationFlags(normalized),
    ...detectEmployeeDeletionFlags(normalized),
    ...detectAfterHoursFlags(normalized),
  ];

  return flags.sort((left, right) =>
    left.timestamp.getTime() - right.timestamp.getTime()
    || left.ruleName.localeCompare(right.ruleName)
    || left.actorId.localeCompare(right.actorId)
  );
};

export const getAuditMonitorFlags = async (
  windowHours: number = AUDIT_MONITOR_CONFIG.defaultWindowHours,
  now = new Date()
): Promise<AuditMonitorFlag[]> => {
  if (!Number.isInteger(windowHours) || windowHours < 1) {
    throw new RangeError('windowHours must be a positive integer.');
  }

  const boundedWindowHours = Math.min(windowHours, AUDIT_MONITOR_CONFIG.maxWindowHours);
  const start = new Date(now.getTime() - boundedWindowHours * 60 * 60 * 1000);
  const rows = await AuditLog.find({
    timestamp: { $gte: start, $lte: now },
  })
    .sort({ timestamp: -1, _id: -1 })
    .limit(AUDIT_MONITOR_CONFIG.queryLimit)
    .lean();
  const actorIds = [...new Set(rows.flatMap((row) => {
    const actorId = row.actorId?.toString();
    return actorId ? [actorId] : [];
  }))];
  const actors = actorIds.length > 0
    ? await User.find({ _id: { $in: actorIds } }).select('_id role').lean()
    : [];
  const actorRoles = new Map(actors.map((actor) => [actor._id.toString(), actor.role]));

  return analyzeAuditEvents(rows.map((row) => {
    const actorId = row.actorId?.toString();
    return {
      id: row._id?.toString(),
      actorId,
      actorRole: actorId ? actorRoles.get(actorId) : undefined,
      action: row.action,
      timestamp: row.timestamp,
    };
  }));
};
