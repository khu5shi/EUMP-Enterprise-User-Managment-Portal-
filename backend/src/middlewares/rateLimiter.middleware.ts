import rateLimit from 'express-rate-limit';
import { MESSAGES } from '../constants/messages';
import { STATUS_CODES } from '../constants/statusCodes';
import { ApiError } from '../utils/apiError';

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50, // Limit each IP to 50 requests per windowMs
  standardHeaders: true, 
  legacyHeaders: false, 
  handler: (req, res, next) => {
    next(new ApiError(STATUS_CODES.UNPROCESSABLE_ENTITY, MESSAGES.AUTH.RATE_LIMIT_EXCEEDED));
  },
});

export const auditMonitorRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const actor = (req as any).user;
    return actor?._id?.toString() || req.ip;
  },
  handler: (req, res, next) => {
    next(new ApiError(429, 'Audit monitor rate limit exceeded.'));
  },
});
