import { afterEach, describe, expect, it, vi } from 'vitest';
import * as auditService from '../src/services/audit.service';
import {
  AuditMonitorActor,
  checkMaskedPayloadSafety,
  createMaskedAuditPayload,
  prepareMaskedAuditPayload,
  restoreMaskedLabels,
} from '../src/services/auditMonitorMasking.service';
import { AuditMonitorFlag } from '../src/services/auditMonitor.service';
import { logger } from '../src/utils/logger';

const alice: AuditMonitorActor = {
  actorId: '507f1f77bcf86cd799439011',
  role: 'admin',
  firstName: 'Alice',
  lastName: 'Example',
  email: 'alice@example.com',
};

const flag = (actorId = alice.actorId): AuditMonitorFlag => ({
  ruleName: 'repeated-failed-authentication',
  severity: 'high',
  timestamp: new Date('2026-01-15T10:00:00.000Z'),
  actorId,
  actionType: 'LOGIN_FAILED',
  count: 5,
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('audit monitor masking', () => {
  it('sends only allowed fields and request-scoped labels', () => {
    const user: AuditMonitorActor = {
      actorId: '507f1f77bcf86cd799439012',
      role: 'employee',
      firstName: 'Ravi',
      lastName: 'Kumar',
      email: 'ravi@example.com',
    };
    const result = createMaskedAuditPayload([flag(), flag(user.actorId)], [alice, user]);

    expect(result.payload).toEqual([
      {
        ruleName: 'repeated-failed-authentication',
        severity: 'high',
        actionType: 'LOGIN_FAILED',
        timestamp: '2026-01-15T10:00:00.000Z',
        count: 5,
        actorLabel: 'Admin 1',
      },
      {
        ruleName: 'repeated-failed-authentication',
        severity: 'high',
        actionType: 'LOGIN_FAILED',
        timestamp: '2026-01-15T10:00:00.000Z',
        count: 5,
        actorLabel: 'User A',
      },
    ]);

    const serialized = JSON.stringify(result.payload);
    for (const sensitiveValue of [
      alice.actorId,
      alice.firstName,
      alice.lastName,
      alice.email,
      user.actorId,
      user.firstName,
      user.lastName,
      user.email,
    ]) {
      expect(serialized).not.toContain(sensitiveValue);
    }
    expect(checkMaskedPayloadSafety(result.payload, result.labelMap)).toEqual({ safe: true });
  });

  it('restores labels to real names for the admin response', () => {
    const result = createMaskedAuditPayload([flag()], [alice]);

    expect(restoreMaskedLabels('Admin 1 reviewed the activity.', result.labelMap))
      .toBe('Alice Example reviewed the activity.');
  });

  it('blocks payloads containing emails, IP addresses, long tokens, or mapped values', () => {
    const result = createMaskedAuditPayload([flag()], [alice]);
    const basePayload = result.payload[0];

    expect(checkMaskedPayloadSafety([
      { ...basePayload, actionType: 'alice@example.com' },
    ], result.labelMap)).toEqual({ safe: false, reason: 'email_detected' });
    expect(checkMaskedPayloadSafety([
      { ...basePayload, actionType: '192.0.2.10' },
    ], result.labelMap)).toEqual({ safe: false, reason: 'ip_address_detected' });
    expect(checkMaskedPayloadSafety([
      { ...basePayload, actionType: 'A'.repeat(40) },
    ], result.labelMap)).toEqual({ safe: false, reason: 'token_like_value_detected' });
    expect(checkMaskedPayloadSafety([
      { ...basePayload, actionType: 'Alice Example' },
    ], result.labelMap)).toEqual({ safe: false, reason: 'mapped_identity_detected' });
  });

  it('writes a blocked audit entry without recording the payload', async () => {
    const logAction = vi.spyOn(auditService, 'logAction').mockResolvedValue();
    const unsafeFlag = { ...flag(), actionType: 'alice@example.com' };
    const result = await prepareMaskedAuditPayload(
      [unsafeFlag],
      [alice],
      { actorId: 'admin-id', email: 'admin@example.com' }
    );

    expect(result).toEqual({ safe: false, failureReason: 'email_detected' });
    expect(logAction).toHaveBeenCalledWith(
      'admin-id',
      'admin@example.com',
      'AI_AUDIT_MONITOR',
      undefined,
      undefined,
      {
        eventCount: 0,
        masked: true,
        result: 'blocked',
        failureReason: 'email_detected',
      }
    );
    expect(JSON.stringify(logAction.mock.calls)).not.toContain('alice@example.com');
  });

  it('still blocks an unsafe payload if writing the blocked audit entry fails', async () => {
    vi.spyOn(auditService, 'logAction').mockRejectedValue(new Error('audit write failed'));
    vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    const unsafeFlag = { ...flag(), actionType: 'alice@example.com' };

    const result = await prepareMaskedAuditPayload(
      [unsafeFlag],
      [alice],
      { actorId: 'admin-id', email: 'admin@example.com' }
    );

    expect(result).toEqual({ safe: false, failureReason: 'email_detected' });
  });
});
