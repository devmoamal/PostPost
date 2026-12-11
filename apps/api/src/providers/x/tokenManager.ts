import { AccountStatus, ErrorCode } from '@postpost/shared';
import { socialAccountsRepository } from '@/features/social-accounts/repositories/index';
import { decryptSecret, encryptSecret } from '@/lib/crypto';
import { AppError } from '@/lib/errors';
import { logger } from '@/lib/logger';
import { getProvider } from '@/providers/registry';
import { ProviderCallError } from '@/providers/types';

const REFRESH_LEEWAY_MS = 120_000;
const DB_COMMIT_MAX_ATTEMPTS = 3;

export function accessTokenAad(accountId: string): string {
  return `social_accounts:${accountId}:access_token_encrypted`;
}

export function refreshTokenAad(accountId: string): string {
  return `social_accounts:${accountId}:refresh_token_encrypted`;
}

const inFlightRefreshes = new Map<string, Promise<string>>();

async function commitRefreshedTokensWithRetry(
  accountId: string,
  update: {
    accessTokenEncrypted: string;
    refreshTokenEncrypted: string | null;
    tokenExpiresAt: Date | null;
    scopes: string[];
  },
): Promise<void> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= DB_COMMIT_MAX_ATTEMPTS; attempt += 1) {
    try {
      await socialAccountsRepository.updateAccountById(accountId, {
        ...update,
        status: AccountStatus.ACTIVE,
      });
      return;
    } catch (err) {
      lastError = err;
      logger.warn({ err, accountId, attempt }, 'Transient DB failure committing refreshed tokens');
      if (attempt < DB_COMMIT_MAX_ATTEMPTS) {
        await Bun.sleep(50 * attempt);
      }
    }
  }
  throw lastError;
}

async function resolveOrRefreshAccessToken(
  socialAccountId: string,
  forceRefresh: boolean,
): Promise<string> {
  // Short DB read outside any HTTP call
  const account = await socialAccountsRepository.findByIdActive(socialAccountId);
  if (!account) {
    throw new AppError(ErrorCode.NOT_FOUND, 'Social account not found');
  }

  if (account.status === AccountStatus.REVOKED) {
    throw new AppError(
      ErrorCode.SOCIAL_ACCOUNT_REAUTH_REQUIRED,
      'Social account has been revoked; please reconnect',
    );
  }

  const nowMs = Date.now();
  const notExpiringSoon =
    account.tokenExpiresAt === null || account.tokenExpiresAt.getTime() > nowMs + REFRESH_LEEWAY_MS;

  if (!forceRefresh && account.status === AccountStatus.ACTIVE && notExpiringSoon) {
    return decryptSecret(account.accessTokenEncrypted, accessTokenAad(account.id));
  }

  if (!account.refreshTokenEncrypted) {
    await socialAccountsRepository.updateAccountStatus(account.id, AccountStatus.EXPIRED);
    throw new AppError(
      ErrorCode.SOCIAL_ACCOUNT_REAUTH_REQUIRED,
      'Social account token expired and no refresh token is available; please reconnect',
    );
  }

  const decryptedRefreshToken = decryptSecret(
    account.refreshTokenEncrypted,
    refreshTokenAad(account.id),
  );

  let refreshed;
  try {
    // External HTTP refresh strictly outside any DB transaction
    refreshed = await getProvider(account.provider).refreshAccessToken(decryptedRefreshToken);
  } catch (err) {
    if (err instanceof ProviderCallError && (err.isInvalidGrant || err.status === 401)) {
      await socialAccountsRepository.updateAccountStatus(account.id, AccountStatus.EXPIRED);
      throw new AppError(
        ErrorCode.SOCIAL_ACCOUNT_REAUTH_REQUIRED,
        'Social account authorization expired; please reconnect',
      );
    }
    throw err;
  }

  const accessTokenEncrypted = encryptSecret(refreshed.accessToken, accessTokenAad(account.id));
  const refreshTokenEncrypted = refreshed.refreshToken
    ? encryptSecret(refreshed.refreshToken, refreshTokenAad(account.id))
    : account.refreshTokenEncrypted;
  const tokenExpiresAt =
    refreshed.expiresIn !== null ? new Date(Date.now() + refreshed.expiresIn * 1000) : null;

  await commitRefreshedTokensWithRetry(account.id, {
    accessTokenEncrypted,
    refreshTokenEncrypted,
    tokenExpiresAt,
    scopes: refreshed.scopes,
  });

  return refreshed.accessToken;
}

export const tokenManager = {
  /**
   * Returns a valid access token, deduplicating concurrent refreshes per socialAccountId.
   */
  async getValidAccessToken(
    socialAccountId: string,
    options?: { forceRefresh?: boolean },
  ): Promise<string> {
    const forceRefresh = options?.forceRefresh ?? false;
    const existing = inFlightRefreshes.get(socialAccountId);
    if (existing) {
      if (!forceRefresh) {
        return existing;
      }
      // Wait for any in-flight non-forced resolution before triggering a forced refresh
      await existing.catch(() => undefined);
    }

    const active = inFlightRefreshes.get(socialAccountId);
    if (active && !forceRefresh) {
      return active;
    }

    const promise = resolveOrRefreshAccessToken(
      socialAccountId,
      forceRefresh,
    ).finally(() => {
      if (inFlightRefreshes.get(socialAccountId) === promise) {
        inFlightRefreshes.delete(socialAccountId);
      }
    });

    inFlightRefreshes.set(socialAccountId, promise);
    return promise;
  },

  /**
   * Executes a provider call with a valid token and performs one reactive forceRefresh retry on 401.
   */
  async withAccountTokenRetry<T>(
    socialAccountId: string,
    operation: (accessToken: string) => Promise<T>,
  ): Promise<T> {
    const token = await tokenManager.getValidAccessToken(socialAccountId);
    try {
      return await operation(token);
    } catch (err) {
      if (err instanceof ProviderCallError && err.status === 401) {
        const refreshedToken = await tokenManager.getValidAccessToken(socialAccountId, {
          forceRefresh: true,
        });
        return operation(refreshedToken);
      }
      throw err;
    }
  },

  /**
   * Awaits any in-flight token refreshes during graceful shutdown.
   */
  async drainInFlightRefreshes(): Promise<void> {
    if (inFlightRefreshes.size === 0) {
      return;
    }
    await Promise.allSettled([...inFlightRefreshes.values()]);
  },
};
