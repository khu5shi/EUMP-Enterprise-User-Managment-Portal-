import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { ENV } from '../config/env';
import { ApiError } from '../utils/apiError';
import { STATUS_CODES } from '../constants/statusCodes';

export const csrfProtection = (req: Request, res: Response, next: NextFunction) => {
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];

  // Helper to issue CSRF cookie
  const issueCsrfCookie = () => {
    const csrfToken = crypto.randomBytes(32).toString('hex');
    res.cookie('csrfToken', csrfToken, {
      secure: ENV.NODE_ENV === 'production',
      sameSite: 'lax',
      httpOnly: false, // Readable by client JS to attach to custom header
      path: '/',
    });
    return csrfToken;
  };

  // 1. Safe methods: issue cookie if not present and continue
  if (safeMethods.includes(req.method)) {
    if (!req.cookies?.csrfToken) {
      issueCsrfCookie();
    }
    return next();
  }

  // 2. Mutating methods (POST, PUT, DELETE)
  const cookieToken = req.cookies?.csrfToken;
  const headerToken = (req.headers['x-csrf-token'] as string) || (req.body?.csrfToken as string);

  // If no CSRF cookie exists yet, issue one immediately for this response
  if (!cookieToken) {
    const newToken = issueCsrfCookie();
    // Allow the request if client provided header matching or initialization request
    if (headerToken && headerToken === newToken) {
      return next();
    }
    // If first-party signup/login or pre-register, issue token & allow initial handshake
    if (req.path.includes('/auth/login') || req.path.includes('/auth/register') || req.path.includes('/auth/pre-register')) {
      return next();
    }
    return next(new ApiError(STATUS_CODES.FORBIDDEN, "Invalid or missing CSRF token."));
  }

  // Standard validation when CSRF cookie is present
  if (!headerToken || cookieToken !== headerToken) {
    return next(new ApiError(STATUS_CODES.FORBIDDEN, "Invalid or missing CSRF token."));
  }

  next();
};

export default csrfProtection;
