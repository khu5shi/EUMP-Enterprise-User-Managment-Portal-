import { afterEach, describe, expect, it, vi } from 'vitest';
import { AUDIT_MONITOR_CONFIG } from '../src/config/auditMonitor.config';
import {
  clearAuditMonitorCache,
  getAuditMonitorResponse,
} from '../src/services/auditMonitorEndpoint.service';
import { AuditMonitorFlag } from '../src/services/auditMonitor.service';

const flag: AuditMonitorFlag = {
  ruleName: 'repeated-failed-authentication',
  severity: 'high',
  timestamp: new Date('2026-01-15T10:00:00.000Z'),
  actorId: '507f1f77bcf86cd799439011',
  actionType: 'LOGIN_FAILED',
  count: 5,
};

const admin = {
  actorId: '507f1f77bcf86cd799439099',
  email: 'admin@example.com',
};

afterEach(() => {
  clearAuditMonitorCache();
});

describe('audit monitor endpoint service', () => {
  it('bounds windowHours and caches the response per admin and window', async () => {
    const getFlags = vi.fn(async () => [] as AuditMonitorFlag[]);

    const first = await getAuditMonitorResponse(1000, admin, { getFlags });
    const second = await getAuditMonitorResponse(1000, admin, { getFlags });

    expect(first.windowHours).toBe(AUDIT_MONITOR_CONFIG.maxWindowHours);
    expect(second.cached).toBe(true);
    expect(getFlags).toHaveBeenCalledTimes(1);
  });

  it('restores request-scoped labels in AI output', async () => {
    const getActors = vi.fn(async () => [{
      actorId: flag.actorId,
      role: 'employee',
      firstName: 'Ravi',
      lastName: 'Kumar',
      email: 'ravi@example.com',
    }]);
    const preparePayload = vi.fn(async () => {
      const identity = {
        actorId: flag.actorId,
        displayName: 'Ravi Kumar',
        email: 'ravi@example.com',
        rawValues: [flag.actorId, 'Ravi', 'Kumar', 'Ravi Kumar', 'ravi@example.com'],
      };
      return {
        safe: true as const,
        payload: [{
          ruleName: flag.ruleName,
          severity: flag.severity,
          actionType: flag.actionType,
          timestamp: flag.timestamp.toISOString(),
          count: flag.count,
          actorLabel: 'User A',
        }],
        labelMap: new Map([['User A', identity]]),
      };
    });
    const generateSummary = vi.fn(async () => ({
      riskLevel: 'high' as const,
      summary: 'User A had repeated failures.',
      recommendedActions: ['Review User A.'],
      aiAvailable: true,
    }));

    const result = await getAuditMonitorResponse(24, admin, {
      getFlags: async () => [flag],
      getActors,
      preparePayload,
      generateSummary,
    });

    expect(result.summary).toBe('Ravi Kumar had repeated failures.');
    expect(result.recommendedActions).toEqual(['Review Ravi Kumar.']);
  });

  it('returns a safe fallback and skips AI when the payload is blocked', async () => {
    const preparePayload = vi.fn(async () => ({
      safe: false as const,
      failureReason: 'email_detected',
    }));
    const generateSummary = vi.fn();

    const result = await getAuditMonitorResponse(24, admin, {
      getFlags: async () => [flag],
      getActors: async () => [],
      preparePayload,
      generateSummary,
    });

    expect(result.aiAvailable).toBe(false);
    expect(result.failureReason).toBe('email_detected');
    expect(result.summary).toBe('The audit analysis was blocked before any AI request.');
    expect(generateSummary).not.toHaveBeenCalled();
  });
});
