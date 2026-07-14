import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { ENV } from '../config/env';
import { ApiError } from '../utils/apiError';
import { STATUS_CODES } from '../constants/statusCodes';

export const csrfProtection = (req: Request, res: Response, next: NextFunction) => {
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];

  // 1. Generate CSRF token for safe methods if not present
  if (safeMethods.includes(req.method)) {
    if (!req.cookies?.csrfToken) {
      const csrfToken = crypto.randomBytes(32).toString('hex');
      res.cookie('csrfToken', csrfToken, {
        secure: ENV.NODE_ENV === 'production',
        sameSite: 'lax',
        httpOnly: false, // Must be readable by client JS to send in custom header
        path: '/',
      });
    }
    return next();
  }

  // 2. Validate CSRF token for mutating methods
  const cookieToken = req.cookies?.csrfToken;
  const headerToken = (req.headers['x-csrf-token'] as string) || (req.body?.csrfToken as string);

  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    return next(new ApiError(STATUS_CODES.FORBIDDEN, "Invalid or missing CSRF token."));
  }

  next();
};

export default csrfProtection;
