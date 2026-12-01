import { User } from '../models/user.model';
import { ENV } from '../config/env';
import { AUDIT_MONITOR_CONFIG } from '../config/auditMonitor.config';
import { AuditMonitorFlag, getAuditMonitorFlags } from './auditMonitor.service';
import {
  AuditMonitorAiSummary,
  generateAuditMonitorSummary,
} from './auditMonitorAi.service';
import {
  AuditMonitorActor,
  MaskedIdentity,
  PreparedAuditPayload,
  prepareMaskedAuditPayload,
  restoreMaskedLabels,
} from './auditMonitorMasking.service';

export interface AuditMonitorRequestActor {
  actorId: string;
  email: string;
}

export interface AuditMonitorResponse {
  windowHours: number;
  riskLevel: AuditMonitorAiSummary['riskLevel'];
  summary: string;
  recommendedActions: string[];
  flags: Array<{
    ruleName: string;
    severity: AuditMonitorFlag['severity'];
    timestamp: string;
    actorId: string;
    actionType: string;
    count: number;
  }>;
  aiAvailable: boolean;
  failureReason?: string;
  cached: boolean;
}

export interface AuditMonitorEndpointDependencies {
  getFlags?: (windowHours: number) => Promise<AuditMonitorFlag[]>;
  getActors?: (actorIds: string[]) => Promise<AuditMonitorActor[]>;
  preparePayload?: (
    flags: readonly AuditMonitorFlag[],
    actors: readonly AuditMonitorActor[],
    admin: AuditMonitorRequestActor
  ) => Promise<PreparedAuditPayload>;
  generateSummary?: (
    payload: Parameters<typeof generateAuditMonitorSummary>[0],
    flags: readonly AuditMonitorFlag[],
    admin: AuditMonitorRequestActor
  ) => Promise<AuditMonitorAiSummary & { aiAvailable: boolean; failureReason?: string }>;
}

interface CacheEntry {
  expiresAt: number;
  value: AuditMonitorResponse;
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const responseCache = new Map<string, CacheEntry>();

const defaultGetActors = async (actorIds: string[]): Promise<AuditMonitorActor[]> => {
  if (actorIds.length === 0) {
    return [];
  }

  const users = await User.find({ _id: { $in: actorIds } })
    .select('_id role firstName lastName email')
    .lean();

  return users.map((user) => ({
    actorId: user._id.toString(),
    role: user.role,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
  }));
};

export const clearAuditMonitorCache = (): void => {
  responseCache.clear();
};

export const getAuditMonitorResponse = async (
  windowHours: number,
  admin: AuditMonitorRequestActor,
  dependencies: AuditMonitorEndpointDependencies = {}
): Promise<AuditMonitorResponse> => {
  if (!Number.isInteger(windowHours) || windowHours < 1) {
    throw new RangeError('windowHours must be a positive integer.');
  }

  const boundedWindowHours = Math.min(windowHours, AUDIT_MONITOR_CONFIG.maxWindowHours);
  const cacheKey = `${admin.actorId}:${boundedWindowHours}`;
  const now = Date.now();
  const cached = responseCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return { ...cached.value, cached: true };
  }
  if (cached) {
    responseCache.delete(cacheKey);
  }

  const getFlags = dependencies.getFlags ?? getAuditMonitorFlags;
  const getActors = dependencies.getActors ?? defaultGetActors;
  const preparePayload = dependencies.preparePayload ?? prepareMaskedAuditPayload;
  const generateSummary = dependencies.generateSummary
    ?? ((payload, flags, actor) => generateAuditMonitorSummary(payload, flags, actor));

  const flags = await getFlags(boundedWindowHours);

  let aiSummary: AuditMonitorAiSummary & {
    aiAvailable: boolean;
    failureReason?: string;
  };
  let labelMap = new Map<string, MaskedIdentity>();

  if (flags.length === 0) {
    aiSummary = {
      riskLevel: 'low',
      summary: 'No suspicious activity found.',
      recommendedActions: [],
      aiAvailable: Boolean(ENV.GEMINI_API_KEY?.trim() && ENV.GEMINI_MODEL?.trim()),
    };
  } else {
    const actorIds = [...new Set(flags.map((flag) => flag.actorId))];
    const actors = await getActors(actorIds);
    const prepared = await preparePayload(flags, actors, admin);

    if (prepared.safe) {
      labelMap = prepared.labelMap;
      aiSummary = await generateSummary(prepared.payload, flags, admin);
    } else {
      aiSummary = {
        riskLevel: 'medium',
        summary: 'The audit analysis was blocked before any AI request.',
        recommendedActions: ['Review the audit monitor payload safety configuration.'],
        aiAvailable: false,
        failureReason: prepared.failureReason,
      };
    }
  }

  const restoredSummary = restoreMaskedLabels(aiSummary.summary, labelMap);
  const response: AuditMonitorResponse = {
    windowHours: boundedWindowHours,
    riskLevel: aiSummary.riskLevel,
    summary: restoredSummary,
    recommendedActions: aiSummary.recommendedActions.map((action) =>
      restoreMaskedLabels(action, labelMap)
    ),
    flags: flags.map((flag) => ({
      ruleName: flag.ruleName,
      severity: flag.severity,
      timestamp: flag.timestamp.toISOString(),
      actorId: flag.actorId,
      actionType: flag.actionType,
      count: flag.count,
    })),
    aiAvailable: aiSummary.aiAvailable,
    ...(aiSummary.failureReason ? { failureReason: aiSummary.failureReason } : {}),
    cached: false,
  };

  responseCache.set(cacheKey, {
    expiresAt: now + CACHE_TTL_MS,
    value: response,
  });

  return response;
};
