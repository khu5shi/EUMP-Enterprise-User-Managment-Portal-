import jwt from 'jsonwebtoken';
import { ENV } from '../config/env';

interface TokenPayload {
  userId: string;
}

export const generateAccessToken = (userId: string): string => {
  return jwt.sign({ userId }, ENV.JWT_ACCESS_SECRET, {
    expiresIn: '15m',
  });
};

export const generateRefreshToken = (userId: string): string => {
  return jwt.sign({ userId }, ENV.JWT_REFRESH_SECRET, {
    expiresIn: '7d',
  });
};

export const generateResetToken = (userId: string): string => {
  return jwt.sign({ userId }, ENV.JWT_RESET_SECRET, {
    expiresIn: '15m',
  });
};

export const verifyAccessToken = (token: string): TokenPayload => {
  return jwt.verify(token, ENV.JWT_ACCESS_SECRET) as TokenPayload;
};

export const verifyRefreshToken = (token: string): TokenPayload => {
  return jwt.verify(token, ENV.JWT_REFRESH_SECRET) as TokenPayload;
};

export const verifyResetToken = (token: string): TokenPayload => {
  return jwt.verify(token, ENV.JWT_RESET_SECRET) as TokenPayload;
};
