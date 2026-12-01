import { afterEach, describe, expect, it, vi } from 'vitest';
import { User } from '../src/models/user.model';
import { forgotPasswordService } from '../src/services/auth.service';
import * as passwordResetService from '../src/services/passwordReset.service';
import { logger } from '../src/utils/logger';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('forgotPasswordService', () => {
  it('does not send a reset email or disclose a missing account', async () => {
    const findOne = vi.spyOn(User, 'findOne').mockReturnValue(Promise.resolve(null) as never);
    const sendLink = vi.spyOn(passwordResetService, 'sendPasswordResetLink');

    await expect(forgotPasswordService('unknown@example.com')).resolves.toBeUndefined();

    expect(findOne).toHaveBeenCalledWith({
      email: 'unknown@example.com',
      isDeleted: false,
      isVerified: true,
    });
    expect(sendLink).not.toHaveBeenCalled();
  });

  it('returns the same generic outcome when delivery fails and logs the failure', async () => {
    const user = {
      _id: { toString: () => 'user-123' },
      email: 'user@example.com',
    };
    vi.spyOn(User, 'findOne').mockReturnValue(Promise.resolve(user) as never);
    vi.spyOn(passwordResetService, 'sendPasswordResetLink')
      .mockRejectedValue(new passwordResetService.PasswordResetEmailDeliveryError(new Error('SMTP failure')));
    const errorLog = vi.spyOn(logger, 'error').mockImplementation(() => undefined);

    await expect(forgotPasswordService('user@example.com')).resolves.toBeUndefined();
    expect(errorLog).toHaveBeenCalledWith(
      'Password reset email delivery failed; returning the non-enumerating response.',
      { errorName: 'Error' }
    );
  });

  it('propagates database failures instead of hiding them', async () => {
    const databaseError = new Error('database unavailable');
    vi.spyOn(User, 'findOne').mockReturnValue(Promise.reject(databaseError) as never);

    await expect(forgotPasswordService('user@example.com')).rejects.toBe(databaseError);
  });
});
