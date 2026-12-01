import { isIP } from 'node:net';
import { logAction } from './audit.service';
import { AuditMonitorFlag } from './auditMonitor.service';
import { logger } from '../utils/logger';

export interface AuditMonitorActor {
  actorId: string;
  role?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
}

export interface MaskedIdentity {
  actorId: string;
  displayName: string;
  email?: string;
  rawValues: string[];
}

export interface MaskedAuditEvent {
  ruleName: string;
  severity: AuditMonitorFlag['severity'];
  actionType: string;
  timestamp: string;
  count: number;
  actorLabel: string;
}

export type PayloadSafetyResult =
  | { safe: true }
  | { safe: false; reason: string };

export type PreparedAuditPayload =
  | {
    safe: true;
    payload: MaskedAuditEvent[];
    labelMap: Map<string, MaskedIdentity>;
  }
  | {
    safe: false;
    failureReason: string;
  };

const emailPattern = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
const ipv4Candidates = /(?:\d{1,3}\.){3}\d{1,3}/g;
const ipv6Candidates = /(?:[A-F0-9]{0,4}:){2,7}[A-F0-9]{0,4}/gi;
const tokenLikePattern = /\b[A-Z0-9_-]{32,}\b/i;

const toAlphabeticLabel = (index: number): string => {
  let value = index + 1;
  let label = '';

  while (value > 0) {
    value -= 1;
    label = String.fromCharCode(65 + (value % 26)) + label;
    value = Math.floor(value / 26);
  }

  return label;
};

const createIdentity = (actor: AuditMonitorActor | undefined, actorId: string): MaskedIdentity => {
  const firstName = actor?.firstName?.trim();
  const lastName = actor?.lastName?.trim();
  const displayName = [firstName, lastName].filter(Boolean).join(' ') || actor?.email || '';
  const rawValues = [
    actorId,
    firstName,
    lastName,
    displayName,
    actor?.email,
  ].filter((value): value is string => Boolean(value));

  return {
    actorId,
    displayName,
    email: actor?.email,
    rawValues: [...new Set(rawValues)],
  };
};

export const createMaskedAuditPayload = (
  flags: readonly AuditMonitorFlag[],
  actors: readonly AuditMonitorActor[]
): { payload: MaskedAuditEvent[]; labelMap: Map<string, MaskedIdentity> } => {
  const actorsById = new Map(actors.map((actor) => [actor.actorId, actor]));
  const labelsByActorId = new Map<string, string>();
  const labelMap = new Map<string, MaskedIdentity>();
  let adminIndex = 0;
  let userIndex = 0;

  const payload = flags.map((flag) => {
    let actorLabel = labelsByActorId.get(flag.actorId);
    if (!actorLabel) {
      const actor = actorsById.get(flag.actorId);
      actorLabel = actor?.role === 'admin'
        ? `Admin ${++adminIndex}`
        : `User ${toAlphabeticLabel(userIndex++)}`;
      labelsByActorId.set(flag.actorId, actorLabel);
      labelMap.set(actorLabel, createIdentity(actor, flag.actorId));
    }

    return {
      ruleName: flag.ruleName,
      severity: flag.severity,
      actionType: flag.actionType,
      timestamp: flag.timestamp.toISOString(),
      count: flag.count,
      actorLabel,
    };
  });

  return { payload, labelMap };
};

const containsIpAddress = (value: string): boolean => {
  const ipv4Matches = value.match(ipv4Candidates) || [];
  const ipv6Matches = value.match(ipv6Candidates) || [];

  return ipv4Matches.some((candidate) => isIP(candidate) === 4)
    || ipv6Matches.some((candidate) => isIP(candidate) === 6);
};

export const checkMaskedPayloadSafety = (
  payload: readonly MaskedAuditEvent[],
  labelMap: ReadonlyMap<string, MaskedIdentity>
): PayloadSafetyResult => {
  const serialized = JSON.stringify(payload);
  if (emailPattern.test(serialized)) {
    return { safe: false, reason: 'email_detected' };
  }
  if (containsIpAddress(serialized)) {
    return { safe: false, reason: 'ip_address_detected' };
  }
  if (tokenLikePattern.test(serialized)) {
    return { safe: false, reason: 'token_like_value_detected' };
  }

  const withoutLabels = [...labelMap.keys()].reduce(
    (value, label) => value.split(label).join(''),
    serialized
  );
  for (const identity of labelMap.values()) {
    if (identity.rawValues.some((value) => withoutLabels.includes(value))) {
      return { safe: false, reason: 'mapped_identity_detected' };
    }
  }

  return { safe: true };
};

export const prepareMaskedAuditPayload = async (
  flags: readonly AuditMonitorFlag[],
  actors: readonly AuditMonitorActor[],
  admin: { actorId: string; email: string }
): Promise<PreparedAuditPayload> => {
  const { payload, labelMap } = createMaskedAuditPayload(flags, actors);
  const safety = checkMaskedPayloadSafety(payload, labelMap);

  if (!safety.safe) {
    try {
      await logAction(
        admin.actorId,
        admin.email,
        'AI_AUDIT_MONITOR',
        undefined,
        undefined,
        {
          eventCount: 0,
          masked: true,
          result: 'blocked',
          failureReason: safety.reason,
        }
      );
    } catch (error) {
      logger.error('Failed to write blocked AI audit monitor audit entry.', error);
    }
    return { safe: false, failureReason: safety.reason };
  }

  return { safe: true, payload, labelMap };
};

export const restoreMaskedLabels = (
  text: string,
  labelMap: ReadonlyMap<string, MaskedIdentity>
): string =>
  [...labelMap.entries()]
    .sort(([left], [right]) => right.length - left.length)
    .reduce(
      (restored, [label, identity]) =>
        restored.split(label).join(identity.displayName || label),
      text
    );
