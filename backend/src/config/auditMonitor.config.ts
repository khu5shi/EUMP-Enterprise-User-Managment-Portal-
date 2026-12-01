import { ENV } from './env';

export const AUDIT_MONITOR_CONFIG = {
  defaultWindowHours: 24,
  maxWindowHours: 96,
  queryLimit: 1000,
  aiTimeoutMs: 10_000,
  failedAuthentication: {
    ruleName: 'repeated-failed-authentication',
    severity: 'high' as const,
    threshold: 5,
    windowMs: 15 * 60 * 1000,
    actions: ['LOGIN_FAILED', 'OTP_FAILED'],
  },
  employeeDeletions: {
    ruleName: 'bulk-employee-deletions',
    severity: 'high' as const,
    threshold: 10,
    windowMs: 10 * 60 * 1000,
    action: 'EMPLOYEE_DELETED',
  },
  afterHours: {
    ruleName: 'admin-action-outside-working-hours',
    severity: 'medium' as const,
    actions: [
      'ADMIN_UPDATED',
      'EMPLOYEE_CREATED',
      'EMPLOYEE_BLOCKED',
      'EMPLOYEE_UNBLOCKED',
      'EMPLOYEE_DELETED',
      'PASSWORD_RESET_ADMIN',
    ],
  },
  workingHours: {
    start: ENV.AUDIT_WORKING_HOURS_START,
    end: ENV.AUDIT_WORKING_HOURS_END,
    timeZone: ENV.AUDIT_WORKING_HOURS_TIME_ZONE,
  },
} as const;
