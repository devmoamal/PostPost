import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test';
import { AccountStatus, ErrorCode, SocialPlatform } from '@postpost/shared';
import { resetEnvCache } from '@/config/env.config';
import type { SocialAccountRow } from '@/db/schemas/index';
import { socialAccountsRepository } from '@/features/social-accounts/repositories/index';
import { decryptSecret, encryptSecret } from '@/lib/crypto';
import { AppError } from '@/lib/errors';
import { clearProviderOverrides, setProviderOverride } from '@/providers/registry';
import { type OAuthTokenSet, ProviderCallError, type SocialProvider } from '@/providers/types';
import { accessTokenAad, refreshTokenAad, tokenManager } from '@/providers/x/tokenManager';

const VALID_KEY_32 = Buffer.alloc(32, 11).toString('base64');
const ACCOUNT_ID = '01900000-0000-7000-8000-000000000101';
const USER_ID = '01900000-0000-7000-8000-000000000001';

function setupTestEnv(): void {
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL = 'postgres://postgres:postgres@localhost:5432/postpostapp';
  process.env.ENCRYPTION_KEY = `k1:${VALID_KEY_32}`;
  process.env.API_PUBLIC_URL = 'http://localhost:3000';
  process.env.WEB_ORIGIN = 'http://localhost:5173';
  process.env.X_CLIENT_ID = 'test-client';
  process.env.X_CLIENT_SECRET = 'test-secret';
  resetEnvCache();
}

function makeAccountRow(overrides: Partial<SocialAccountRow> = {}): SocialAccountRow {
  const now = new Date();
  return {
    id: ACCOUNT_ID,
    userId: USER_ID,
    provider: SocialPlatform.X,
    providerAccountId: 'x-123',
    username: 'tester',
    displayName: 'Tester',
    avatarUrl: null,
    accessTokenEncrypted: encryptSecret('initial-access-token', accessTokenAad(ACCOUNT_ID)),
    refreshTokenEncrypted: encryptSecret('initial-refresh-token', refreshTokenAad(ACCOUNT_ID)),
    tokenExpiresAt: new Date(now.getTime() + 60 * 60 * 1000),
    scopes: ['tweet.read', 'tweet.write', 'users.read', 'offline.access'],
    status: AccountStatus.ACTIVE,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    ...overrides,
  };
}

function makeMockProvider(
  refreshImpl: (refreshToken: string) => Promise<OAuthTokenSet>,
): SocialProvider {
  return {
    platform: SocialPlatform.X,
    buildAuthUrl: () => 'https://x.com/i/oauth2/authorize',
    exchangeCode: async () => {
      throw new Error('Not implemented in test');
    },
    refreshAccessToken: refreshImpl,
    getProfile: async () => {
      throw new Error('Not implemented in test');
    },
    publishThread: async () => ({ publishedItems: [] }),
    deletePost: async () => 'deleted',
  };
}

describe('TokenManager', () => {
  const spies: Array<{ mockRestore: () => void }> = [];

  beforeEach(() => {
    setupTestEnv();
  });

  afterEach(async () => {
    await tokenManager.drainInFlightRefreshes();
    for (const spy of spies.splice(0)) {
      spy.mockRestore();
    }
    clearProviderOverrides();
    resetEnvCache();
  });

  test('returns decrypted access token directly when active and not expiring within 120s', async () => {
    const account = makeAccountRow({
      tokenExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });

    spies.push(
      spyOn(socialAccountsRepository, 'findByIdActive').mockResolvedValue(account),
    );

    let refreshCount = 0;
    setProviderOverride(
      SocialPlatform.X,
      makeMockProvider(async () => {
        refreshCount += 1;
        throw new Error('Should not refresh');
      }),
    );

    const token = await tokenManager.getValidAccessToken(ACCOUNT_ID);
    expect(token).toBe('initial-access-token');
    expect(refreshCount).toBe(0);
  });

  test('deduplicates concurrent getValidAccessToken(id) calls into a single upstream refreshAccessToken call', async () => {
    const expiringAccount = makeAccountRow({
      // Expires in 30s (< 120s leeway)
      tokenExpiresAt: new Date(Date.now() + 30_000),
    });

    let storedAccount = expiringAccount;
    spies.push(
      spyOn(socialAccountsRepository, 'findByIdActive').mockImplementation(async () => storedAccount),
      spyOn(socialAccountsRepository, 'updateAccountById').mockImplementation(async (_id, data) => {
        storedAccount = {
          ...storedAccount,
          ...data,
        };
        return storedAccount;
      }),
    );

    let refreshCallCount = 0;
    let releaseRefresh!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseRefresh = resolve;
    });

    setProviderOverride(
      SocialPlatform.X,
      makeMockProvider(async (refreshToken) => {
        refreshCallCount += 1;
        expect(refreshToken).toBe('initial-refresh-token');
        await gate;
        return {
          accessToken: 'fresh-access-token',
          refreshToken: 'fresh-refresh-token',
          expiresIn: 7200,
          scopes: ['tweet.read', 'tweet.write', 'users.read', 'offline.access'],
        };
      }),
    );

    const p1 = tokenManager.getValidAccessToken(ACCOUNT_ID);
    const p2 = tokenManager.getValidAccessToken(ACCOUNT_ID);
    const p3 = tokenManager.getValidAccessToken(ACCOUNT_ID);

    // Yield to allow async DB lookup + refresh start
    await Bun.sleep(10);
    expect(refreshCallCount).toBe(1);

    releaseRefresh();
    const [t1, t2, t3] = await Promise.all([p1, p2, p3]);

    expect(t1).toBe('fresh-access-token');
    expect(t2).toBe('fresh-access-token');
    expect(t3).toBe('fresh-access-token');
    expect(refreshCallCount).toBe(1);
    expect(
      decryptSecret(storedAccount.accessTokenEncrypted, accessTokenAad(ACCOUNT_ID)),
    ).toBe('fresh-access-token');
    expect(
      decryptSecret(storedAccount.refreshTokenEncrypted!, refreshTokenAad(ACCOUNT_ID)),
    ).toBe('fresh-refresh-token');
  });

  test('marks account expired and throws SOCIAL_ACCOUNT_REAUTH_REQUIRED when refreshTokenEncrypted is null', async () => {
    const account = makeAccountRow({
      tokenExpiresAt: new Date(Date.now() - 10_000),
      refreshTokenEncrypted: null,
    });

    spies.push(
      spyOn(socialAccountsRepository, 'findByIdActive').mockResolvedValue(account),
    );
    const statusSpy = spyOn(socialAccountsRepository, 'updateAccountStatus').mockResolvedValue(
      undefined,
    );
    spies.push(statusSpy);

    try {
      await tokenManager.getValidAccessToken(ACCOUNT_ID);
      throw new Error('Expected AppError');
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      const appErr = err as AppError;
      expect(appErr.code).toBe(ErrorCode.SOCIAL_ACCOUNT_REAUTH_REQUIRED);
      expect(statusSpy).toHaveBeenCalledWith(ACCOUNT_ID, AccountStatus.EXPIRED);
    }
  });

  test('throws SOCIAL_ACCOUNT_REAUTH_REQUIRED immediately for REVOKED account', async () => {
    const account = makeAccountRow({
      status: AccountStatus.REVOKED,
    });

    spies.push(
      spyOn(socialAccountsRepository, 'findByIdActive').mockResolvedValue(account),
    );

    let refreshCalled = false;
    setProviderOverride(
      SocialPlatform.X,
      makeMockProvider(async () => {
        refreshCalled = true;
        throw new Error('Should not refresh');
      }),
    );

    try {
      await tokenManager.getValidAccessToken(ACCOUNT_ID);
      throw new Error('Expected AppError');
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).code).toBe(ErrorCode.SOCIAL_ACCOUNT_REAUTH_REQUIRED);
      expect(refreshCalled).toBe(false);
    }
  });

  test('forceRefresh: true refreshes token cleanly even when not expired', async () => {
    const account = makeAccountRow({
      tokenExpiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });

    spies.push(
      spyOn(socialAccountsRepository, 'findByIdActive').mockResolvedValue(account),
    );
    const updateSpy = spyOn(socialAccountsRepository, 'updateAccountById').mockResolvedValue(
      account,
    );
    spies.push(updateSpy);

    let refreshCount = 0;
    setProviderOverride(
      SocialPlatform.X,
      makeMockProvider(async (refreshToken) => {
        refreshCount += 1;
        expect(refreshToken).toBe('initial-refresh-token');
        return {
          accessToken: 'forced-new-access-token',
          refreshToken: 'forced-new-refresh-token',
          expiresIn: 7200,
          scopes: ['tweet.read', 'tweet.write', 'users.read', 'offline.access'],
        };
      }),
    );

    const token = await tokenManager.getValidAccessToken(ACCOUNT_ID, { forceRefresh: true });
    expect(token).toBe('forced-new-access-token');
    expect(refreshCount).toBe(1);
    expect(updateSpy).toHaveBeenCalledTimes(1);
  });

  test('marks account expired and throws SOCIAL_ACCOUNT_REAUTH_REQUIRED on 400 invalid_grant', async () => {
    const account = makeAccountRow({
      tokenExpiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });

    spies.push(
      spyOn(socialAccountsRepository, 'findByIdActive').mockResolvedValue(account),
    );
    const statusSpy = spyOn(socialAccountsRepository, 'updateAccountStatus').mockResolvedValue(
      undefined,
    );
    spies.push(statusSpy);

    setProviderOverride(
      SocialPlatform.X,
      makeMockProvider(async () => {
        throw new ProviderCallError({
          status: 400,
          code: 'INVALID_GRANT',
          message: 'Value passed for the token was invalid.',
          isInvalidGrant: true,
        });
      }),
    );

    try {
      await tokenManager.getValidAccessToken(ACCOUNT_ID, { forceRefresh: true });
      throw new Error('Expected AppError');
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).code).toBe(ErrorCode.SOCIAL_ACCOUNT_REAUTH_REQUIRED);
      expect(statusSpy).toHaveBeenCalledWith(ACCOUNT_ID, AccountStatus.EXPIRED);
    }
  });

  test('withAccountTokenRetry performs one reactive forceRefresh retry on 401 ProviderCallError', async () => {
    const account = makeAccountRow({
      tokenExpiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });

    spies.push(
      spyOn(socialAccountsRepository, 'findByIdActive').mockResolvedValue(account),
      spyOn(socialAccountsRepository, 'updateAccountById').mockResolvedValue(account),
    );

    setProviderOverride(
      SocialPlatform.X,
      makeMockProvider(async () => ({
        accessToken: 'reactive-refreshed-token',
        refreshToken: 'reactive-refresh-token',
        expiresIn: 7200,
        scopes: ['tweet.read', 'tweet.write', 'users.read', 'offline.access'],
      })),
    );

    const seenTokens: string[] = [];
    const result = await tokenManager.withAccountTokenRetry(ACCOUNT_ID, async (accessToken) => {
      seenTokens.push(accessToken);
      if (seenTokens.length === 1) {
        throw new ProviderCallError({
          status: 401,
          code: 'HTTP_401',
          message: 'Unauthorized',
        });
      }
      return 'published-ok';
    });

    expect(result).toBe('published-ok');
    expect(seenTokens).toEqual(['initial-access-token', 'reactive-refreshed-token']);
  });
});
