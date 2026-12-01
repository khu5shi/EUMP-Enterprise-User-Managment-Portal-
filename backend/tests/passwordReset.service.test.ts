import crypto from 'crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { sendPasswordResetLinkEmail } = vi.hoisted(() => ({
  sendPasswordResetLinkEmail: vi.fn(),
}));

vi.mock('../src/services/mail.service', () => ({
  sendPasswordResetLinkEmail,
}));

import { ENV } from '../src/config/env';
import { PasswordResetToken } from '../src/models/passwordResetToken.model';
import {
  consumePasswordResetToken,
  issuePasswordResetToken,
  sendPasswordResetLink,
} from '../src/services/passwordReset.service';

afterEach(() => {
  vi.restoreAllMocks();
  sendPasswordResetLinkEmail.mockReset();
});

describe('password reset tokens', () => {
  it('stores only a hash and assigns a 15-minute expiry', async () => {
    const now = new Date('2026-01-15T12:00:00.000Z');
    vi.useFakeTimers();
    vi.setSystemTime(now);

    const deleteMany = vi.spyOn(PasswordResetToken, 'deleteMany').mockResolvedValue({} as never);
    const create = vi.spyOn(PasswordResetToken, 'create').mockResolvedValue({} as never);

    try {
      const token = await issuePasswordResetToken('user-123');
      const stored = create.mock.calls[0][0] as { tokenHash: string; expiresAt: Date; userId: string };

      expect(token).toMatch(/^[a-f0-9]{64}$/);
      expect(stored.tokenHash).not.toBe(token);
      expect(stored.tokenHash).toBe(crypto.createHash('sha256').update(token).digest('hex'));
      expect(stored.expiresAt.getTime()).toBe(now.getTime() + 15 * 60 * 1000);
      expect(stored.userId).toBe('user-123');
      expect(deleteMany).toHaveBeenCalledWith({ userId: 'user-123' });
    } finally {
      vi.useRealTimers();
    }
  });

  it('emails a frontend reset link with the token in a fragment', async () => {
    vi.spyOn(PasswordResetToken, 'deleteMany').mockResolvedValue({} as never);
    vi.spyOn(PasswordResetToken, 'create').mockResolvedValue({} as never);
    sendPasswordResetLinkEmail.mockResolvedValue(undefined);

    await sendPasswordResetLink('user-123', 'user@example.com');

    const [email, link] = sendPasswordResetLinkEmail.mock.calls[0] as [string, string];
    const parsedLink = new URL(link);
    const token = new URLSearchParams(parsedLink.hash.slice(1)).get('token');

    expect(email).toBe('user@example.com');
    expect(parsedLink.origin).toBe(new URL(ENV.FRONTEND_URL).origin);
    expect(parsedLink.pathname).toBe('/forgot-password');
    expect(parsedLink.searchParams.get('step')).toBe('reset');
    expect(token).toMatch(/^[a-f0-9]{64}$/);
  });

  it('revokes an unused token if email delivery fails', async () => {
    vi.spyOn(PasswordResetToken, 'deleteMany').mockResolvedValue({} as never);
    vi.spyOn(PasswordResetToken, 'create').mockResolvedValue({} as never);
    const deleteOne = vi.spyOn(PasswordResetToken, 'deleteOne').mockResolvedValue({} as never);
    sendPasswordResetLinkEmail.mockRejectedValue(new Error('SMTP unavailable'));

    await expect(sendPasswordResetLink('user-123', 'user@example.com'))
      .rejects.toThrow('Password reset email delivery failed.');

    const [, link] = sendPasswordResetLinkEmail.mock.calls[0] as [string, string];
    const token = new URLSearchParams(new URL(link).hash.slice(1)).get('token')!;
    expect(deleteOne).toHaveBeenCalledWith({
      tokenHash: crypto.createHash('sha256').update(token).digest('hex'),
    });
  });

  it('atomically accepts a token once and filters out expired tokens', async () => {
    const token = 'a'.repeat(64);
    const record = { userId: 'user-123', consumedAt: new Date() };
    const findOneAndUpdate = vi.spyOn(PasswordResetToken, 'findOneAndUpdate')
      .mockReturnValueOnce(Promise.resolve(record) as never)
      .mockReturnValueOnce(Promise.resolve(null) as never);

    await expect(consumePasswordResetToken(token)).resolves.toBe(record);
    await expect(consumePasswordResetToken(token)).resolves.toBeNull();

    const [filter, update, options] = findOneAndUpdate.mock.calls[0];
    expect(filter).toMatchObject({
      tokenHash: crypto.createHash('sha256').update(token).digest('hex'),
      consumedAt: null,
    });
    expect(filter.expiresAt.$gt).toBeInstanceOf(Date);
    expect(update).toMatchObject({ $set: { consumedAt: expect.any(Date) } });
    expect(options).toMatchObject({ new: true });
  });
});
