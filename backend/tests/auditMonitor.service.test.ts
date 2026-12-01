import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuditLog } from '../src/models/auditLog.model';
import {
  analyzeAuditEvents,
  AuditMonitorEvent,
  getAuditMonitorFlags,
} from '../src/services/auditMonitor.service';

const makeEvent = (
  id: string,
  action: string,
  timestamp: string,
  actorId = 'admin-1',
  actorRole = 'admin'
): AuditMonitorEvent => ({
  id,
  actorId,
  actorRole,
  action,
  timestamp,
});

const eventsAtMinutes = (
  action: string,
  minutes: number[],
  actorId = 'admin-1'
): AuditMonitorEvent[] =>
  minutes.map((minute, index) =>
    makeEvent(
      `${action}-${index}`,
      action,
      new Date(Date.UTC(2026, 0, 15, 10, minute)).toISOString(),
      actorId
    )
  );

describe('analyzeAuditEvents', () => {
  it('does not flag four failed OTP attempts', () => {
    const flags = analyzeAuditEvents(eventsAtMinutes('OTP_FAILED', [0, 1, 2, 3]));

    expect(flags).not.toContainEqual(
      expect.objectContaining({ ruleName: 'repeated-failed-authentication' })
    );
  });

  it('flags five failed logins within 15 minutes, but not four', () => {
    const thresholdEvents = eventsAtMinutes('LOGIN_FAILED', [0, 1, 2, 3, 15]);
    const belowThreshold = thresholdEvents.slice(0, 4);

    expect(analyzeAuditEvents(thresholdEvents)).toContainEqual(expect.objectContaining({
      ruleName: 'repeated-failed-authentication',
      actionType: 'LOGIN_FAILED',
      count: 5,
      actorId: 'admin-1',
    }));
    expect(analyzeAuditEvents(belowThreshold)).not.toContainEqual(
      expect.objectContaining({ ruleName: 'repeated-failed-authentication' })
    );
  });

  it('flags five failed OTP attempts within 15 minutes', () => {
    const flags = analyzeAuditEvents(eventsAtMinutes('OTP_FAILED', [0, 1, 2, 3, 15]));

    expect(flags).toContainEqual(expect.objectContaining({
      ruleName: 'repeated-failed-authentication',
      actionType: 'OTP_FAILED',
      count: 5,
    }));
  });

  it('does not combine different failed-authentication action types', () => {
    const mixedEvents = [
      ...eventsAtMinutes('LOGIN_FAILED', [0, 1, 2]),
      ...eventsAtMinutes('OTP_FAILED', [0, 1]),
    ];

    expect(analyzeAuditEvents(mixedEvents)).not.toContainEqual(
      expect.objectContaining({ ruleName: 'repeated-failed-authentication' })
    );
  });

  it('flags ten employee deletions within ten minutes, but not nine', () => {
    const thresholdEvents = eventsAtMinutes('EMPLOYEE_DELETED', [0, 1, 2, 3, 4, 5, 6, 7, 8, 10]);

    expect(analyzeAuditEvents(thresholdEvents)).toContainEqual(expect.objectContaining({
      ruleName: 'bulk-employee-deletions',
      actionType: 'EMPLOYEE_DELETED',
      count: 10,
    }));
    expect(analyzeAuditEvents(thresholdEvents.slice(0, 9))).not.toContainEqual(
      expect.objectContaining({ ruleName: 'bulk-employee-deletions' })
    );
  });

  it('only counts employee deletions performed by admins', () => {
    const employeeEvents = eventsAtMinutes('EMPLOYEE_DELETED', [0, 1, 2, 3, 4, 5, 6, 7, 8, 10], 'employee-1')
      .map((event) => ({ ...event, actorRole: 'employee' }));

    expect(analyzeAuditEvents(employeeEvents)).not.toContainEqual(
      expect.objectContaining({ ruleName: 'bulk-employee-deletions' })
    );
  });

  it('flags admin actions before and after UTC working hours, not at either boundary', () => {
    const flags = analyzeAuditEvents([
      makeEvent('before', 'EMPLOYEE_DELETED', '2026-01-15T08:59:00.000Z'),
      makeEvent('start', 'EMPLOYEE_DELETED', '2026-01-15T09:00:00.000Z'),
      makeEvent('end', 'EMPLOYEE_DELETED', '2026-01-15T17:00:00.000Z'),
    ]);

    expect(flags.filter((flag) => flag.ruleName === 'admin-action-outside-working-hours'))
      .toEqual([
        expect.objectContaining({ timestamp: new Date('2026-01-15T08:59:00.000Z') }),
        expect.objectContaining({ timestamp: new Date('2026-01-15T17:00:00.000Z') }),
      ]);
  });

  it('normalizes offset timestamps before applying the configured timezone', () => {
    const flags = analyzeAuditEvents([
      makeEvent('offset', 'EMPLOYEE_DELETED', '2026-01-15T22:30:00+05:30'),
    ]);

    expect(flags).toContainEqual(expect.objectContaining({
      ruleName: 'admin-action-outside-working-hours',
      timestamp: new Date('2026-01-15T17:00:00.000Z'),
    }));
  });

  it('does not treat an employee event as an after-hours admin action', () => {
    const flags = analyzeAuditEvents([
      makeEvent('employee-action', 'EMPLOYEE_DELETED', '2026-01-15T08:59:00.000Z', 'employee-1', 'employee'),
    ]);

    expect(flags).not.toContainEqual(
      expect.objectContaining({ ruleName: 'admin-action-outside-working-hours' })
    );
  });

  it('returns no flags for empty, incomplete, or invalid events', () => {
    expect(analyzeAuditEvents([])).toEqual([]);
    expect(analyzeAuditEvents([
      { id: 'no-actor', action: 'LOGIN_FAILED', timestamp: '2026-01-15T10:00:00.000Z' },
      { id: 'no-action', actorId: 'admin-1', timestamp: '2026-01-15T10:00:00.000Z' },
      { id: 'bad-date', actorId: 'admin-1', action: 'LOGIN_FAILED', timestamp: 'invalid' },
    ])).toEqual([]);
  });

  it('deduplicates repeated event IDs but counts distinct events at the same timestamp', () => {
    const duplicate = makeEvent('duplicate', 'LOGIN_FAILED', '2026-01-15T10:00:00.000Z');
    const repeated = [duplicate, duplicate, duplicate, duplicate];
    const distinctSameTime = Array.from({ length: 5 }, (_, index) =>
      makeEvent(`same-time-${index}`, 'LOGIN_FAILED', '2026-01-15T10:00:00.000Z')
    );

    expect(analyzeAuditEvents(repeated)).not.toContainEqual(
      expect.objectContaining({ ruleName: 'repeated-failed-authentication' })
    );
    expect(analyzeAuditEvents(distinctSameTime)).toContainEqual(
      expect.objectContaining({ ruleName: 'repeated-failed-authentication', count: 5 })
    );
  });
});

describe('getAuditMonitorFlags', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('uses the default 24-hour window and limits the query to 1,000 newest events', async () => {
    const query = {
      sort: vi.fn(),
      limit: vi.fn(),
      lean: vi.fn().mockResolvedValue([]),
    };
    query.sort.mockReturnValue(query);
    query.limit.mockReturnValue(query);
    vi.spyOn(AuditLog, 'find').mockReturnValue(query as never);

    const now = new Date('2026-01-15T12:00:00.000Z');
    await getAuditMonitorFlags(undefined, now);

    expect(AuditLog.find).toHaveBeenCalledWith({
      timestamp: {
        $gte: new Date('2026-01-14T12:00:00.000Z'),
        $lte: now,
      },
    });
    expect(query.sort).toHaveBeenCalledWith({ timestamp: -1, _id: -1 });
    expect(query.limit).toHaveBeenCalledWith(1000);
  });

  it('caps large windows at the configured 96-hour maximum', async () => {
    const query = {
      sort: vi.fn(),
      limit: vi.fn(),
      lean: vi.fn().mockResolvedValue([]),
    };
    query.sort.mockReturnValue(query);
    query.limit.mockReturnValue(query);
    vi.spyOn(AuditLog, 'find').mockReturnValue(query as never);

    const now = new Date('2026-01-15T12:00:00.000Z');
    await getAuditMonitorFlags(500, now);

    expect(AuditLog.find).toHaveBeenCalledWith({
      timestamp: {
        $gte: new Date('2026-01-11T12:00:00.000Z'),
        $lte: now,
      },
    });
  });
});
