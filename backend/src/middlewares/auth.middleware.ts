import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../utils/generateTokens';
import { User } from '../models/user.model';
import { ApiError } from '../utils/apiError';
import { STATUS_CODES } from '../constants/statusCodes';
import { MESSAGES } from '../constants/messages';
import { ENV } from '../config/env';

export const isAuthenticate = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const token = req.cookies?.accessToken;
    if (!token) {
      throw new ApiError(STATUS_CODES.UNAUTHORIZED, MESSAGES.AUTH.UNAUTHORIZED);
    }

    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch (err: any) {
      if (err.name === 'TokenExpiredError') {
        throw new ApiError(STATUS_CODES.UNAUTHORIZED, MESSAGES.AUTH.SESSION_EXPIRED);
      }
      throw new ApiError(STATUS_CODES.UNAUTHORIZED, MESSAGES.AUTH.UNAUTHORIZED);
    }

    const user = await User.findById(decoded.userId);
    if (!user || user.isDeleted) {
      throw new ApiError(STATUS_CODES.UNAUTHORIZED, MESSAGES.USER.USER_NOT_FOUND);
    }

    // 1. Session check: verify block status
    if (user.employeeStatus === 'temporary_blocked' || user.employeeStatus === 'permanent_blocked') {
      const isProduction = ENV.NODE_ENV === 'production';
      res.clearCookie('accessToken', { httpOnly: true, secure: isProduction, sameSite: 'lax' });
      res.clearCookie('refreshToken', { httpOnly: true, secure: isProduction, sameSite: 'lax' });
      throw new ApiError(STATUS_CODES.FORBIDDEN, 'USER_BLOCKED');
    }

    // 2. Email verification requirement for Admin (Employee can pass unverified to complete profile first)
    if (user.role === 'admin' && !user.isVerified) {
      throw new ApiError(STATUS_CODES.UNAUTHORIZED, MESSAGES.AUTH.LOGIN_UNVERIFIED);
    }

    // Attach user to request
    (req as any).user = user;
    next();
  } catch (error) {
    next(error);
  }
};

export const hasRole = (roles: ('admin' | 'employee')[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = (req as any).user;
      if (!user || !roles.includes(user.role)) {
        throw new ApiError(STATUS_CODES.FORBIDDEN, MESSAGES.AUTH.FORBIDDEN);
      }
      next();
    } catch (error) {
      next(error);
    }
  };
};

export const isFullyActive = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = (req as any).user;
    if (!user) {
      throw new ApiError(STATUS_CODES.UNAUTHORIZED, MESSAGES.AUTH.UNAUTHORIZED);
    }

    if (user.role === 'admin') {
      if (!user.isVerified || !user.isPhoneVerified) {
        throw new ApiError(STATUS_CODES.FORBIDDEN, 'RESTRICTED_ACCESS');
      }
    } else if (user.role === 'employee') {
      if (user.employeeStatus !== 'active') {
        throw new ApiError(STATUS_CODES.FORBIDDEN, 'RESTRICTED_ACCESS');
      }
    }

    next();
  } catch (error) {
    next(error);
  }
};

export default isAuthenticate;
