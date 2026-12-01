import crypto from 'crypto';
import { ENV } from '../config/env';
import { PasswordResetToken } from '../models/passwordResetToken.model';
import { sendPasswordResetLinkEmail } from './mail.service';

const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;

export class PasswordResetEmailDeliveryError extends Error {
  constructor(cause: unknown) {
    super('Password reset email delivery failed.', { cause });
    this.name = 'PasswordResetEmailDeliveryError';
  }
}

const hashResetToken = (token: string): string =>
  crypto.createHash('sha256').update(token).digest('hex');

export const issuePasswordResetToken = async (userId: string): Promise<string> => {
  const token = crypto.randomBytes(32).toString('hex');

  await PasswordResetToken.deleteMany({ userId });
  await PasswordResetToken.create({
    userId,
    tokenHash: hashResetToken(token),
    expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
  });

  return token;
};

export const sendPasswordResetLink = async (userId: string, email: string): Promise<void> => {
  const token = await issuePasswordResetToken(userId);
  const frontendUrl = ENV.FRONTEND_URL.replace(/\/+$/, '');
  const resetLink = `${frontendUrl}/forgot-password?step=reset#token=${encodeURIComponent(token)}`;

  try {
    await sendPasswordResetLinkEmail(email, resetLink);
  } catch (error) {
    await PasswordResetToken.deleteOne({ tokenHash: hashResetToken(token) });
    throw new PasswordResetEmailDeliveryError(error);
  }
};

export const consumePasswordResetToken = async (token: string) => {
  return PasswordResetToken.findOneAndUpdate(
    {
      tokenHash: hashResetToken(token),
      expiresAt: { $gt: new Date() },
      consumedAt: null,
    },
    { $set: { consumedAt: new Date() } },
    { new: true }
  );
};

