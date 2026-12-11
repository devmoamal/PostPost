import { z } from 'zod';
import { AccountStatus, ErrorCode, type SocialAccountDto, SocialPlatform } from '@postpost/shared';
import { getEnv } from '@/config/env.config';
import { getDb } from '@/db/index';
import { SocialAccountMapper } from '@/features/social-accounts/mappers/index';
import { socialAccountsRepository } from '@/features/social-accounts/repositories/index';
import type { XCallbackQuery } from '@/features/social-accounts/schemas/index';
import {
  decryptSecret,
  deriveCodeChallenge,
  encryptSecret,
  generateCodeVerifier,
  generateOpaqueToken,
  timingSafeStringEqual,
} from '@/lib/crypto';
import { AppError } from '@/lib/errors';
import { logger } from '@/lib/logger';
import { getProvider } from '@/providers/registry';
import { accessTokenAad, refreshTokenAad } from '@/providers/x/tokenManager';

const oauthCookiePayloadSchema = z.object({
  state: z.string().min(1),
  codeVerifier: z.string().min(1),
  userId: z.string().uuid(),
  expiresAt: z.number().int(),
});

const OAUTH_TTL_MS = 10 * 60 * 1000;

function oauthCookieAad(userId: string): string {
  return `oauth_cookie:${userId}`;
}

export const socialAccountsService = {
  async listAccounts(userId: string): Promise<SocialAccountDto[]> {
    const rows = await socialAccountsRepository.listByUserId(userId);
    return SocialAccountMapper.toDtoList(rows);
  },

  startXConnect(userId: string): { authorizeUrl: string; encryptedOauthCookie: string } {
    const env = getEnv();
    const state = generateOpaqueToken(32);
    const codeVerifier = generateCodeVerifier();
    const codeChallenge = deriveCodeChallenge(codeVerifier);
    const expiresAt = Date.now() + OAUTH_TTL_MS;

    const encryptedOauthCookie = encryptSecret(
      JSON.stringify({ state, codeVerifier, userId, expiresAt }),
      oauthCookieAad(userId),
    );

    const authorizeUrl = getProvider(SocialPlatform.X).buildAuthUrl({
      state,
      codeChallenge,
      redirectUri: env.X_REDIRECT_URI,
    });

    return { authorizeUrl, encryptedOauthCookie };
  },

  async handleXCallback(
    userId: string,
    encryptedCookie: string | undefined,
    query: XCallbackQuery,
  ): Promise<{ redirectUrl: string }> {
    const env = getEnv();
    const accountsBase = `${env.WEB_ORIGIN}/accounts`;

    if (query.error) {
      return { redirectUrl: `${accountsBase}?error=oauth_denied` };
    }

    if (!encryptedCookie || !query.code || !query.state) {
      return { redirectUrl: `${accountsBase}?error=oauth_invalid` };
    }

    let cookiePayload: z.infer<typeof oauthCookiePayloadSchema>;
    try {
      const decrypted = decryptSecret(encryptedCookie, oauthCookieAad(userId));
      cookiePayload = oauthCookiePayloadSchema.parse(JSON.parse(decrypted));
    } catch (err) {
      logger.warn({ err, userId }, 'Invalid or tampered pp_oauth cookie');
      return { redirectUrl: `${accountsBase}?error=oauth_invalid` };
    }

    if (
      cookiePayload.userId !== userId ||
      !timingSafeStringEqual(cookiePayload.state, query.state) ||
      cookiePayload.expiresAt <= Date.now()
    ) {
      return { redirectUrl: `${accountsBase}?error=oauth_invalid` };
    }

    try {
      const provider = getProvider(SocialPlatform.X);
      const tokenSet = await provider.exchangeCode({
        code: query.code,
        codeVerifier: cookiePayload.codeVerifier,
        redirectUri: env.X_REDIRECT_URI,
      });

      const profile = await provider.getProfile(tokenSet.accessToken);
      const tokenExpiresAt =
        tokenSet.expiresIn !== null ? new Date(Date.now() + tokenSet.expiresIn * 1000) : null;

      const db = getDb();
      await db.transaction(async (tx) => {
        const existing = await socialAccountsRepository.findByOwnerProviderAccountForUpdate(
          userId,
          SocialPlatform.X,
          profile.providerAccountId,
          tx,
        );

        const targetId = existing?.id ?? Bun.randomUUIDv7();
        const accessTokenEncrypted = encryptSecret(tokenSet.accessToken, accessTokenAad(targetId));
        const refreshTokenEncrypted = tokenSet.refreshToken
          ? encryptSecret(tokenSet.refreshToken, refreshTokenAad(targetId))
          : null;

        if (existing) {
          await socialAccountsRepository.updateAccountById(
            existing.id,
            {
              username: profile.username,
              displayName: profile.displayName,
              avatarUrl: profile.avatarUrl,
              accessTokenEncrypted,
              refreshTokenEncrypted,
              tokenExpiresAt,
              scopes: tokenSet.scopes,
              status: AccountStatus.ACTIVE,
            },
            tx,
          );
        } else {
          await socialAccountsRepository.insertAccount(
            {
              id: targetId,
              userId,
              provider: SocialPlatform.X,
              providerAccountId: profile.providerAccountId,
              username: profile.username,
              displayName: profile.displayName,
              avatarUrl: profile.avatarUrl,
              accessTokenEncrypted,
              refreshTokenEncrypted,
              tokenExpiresAt,
              scopes: tokenSet.scopes,
              status: AccountStatus.ACTIVE,
            },
            tx,
          );
        }
      });

      return { redirectUrl: `${accountsBase}?connected=x` };
    } catch (err) {
      logger.warn({ err, userId }, 'X OAuth callback failed');
      return { redirectUrl: `${accountsBase}?error=oauth_failed` };
    }
  },

  async disconnectAccount(userId: string, accountId: string): Promise<void> {
    const db = getDb();
    await db.transaction(async (tx) => {
      const account = await socialAccountsRepository.findByIdForUser(accountId, userId, tx);
      if (!account) {
        throw new AppError(ErrorCode.NOT_FOUND, 'Social account not found');
      }

      const isPublishing = await socialAccountsRepository.hasPublishingPostsForAccount(
        accountId,
        userId,
        tx,
      );
      if (isPublishing) {
        throw new AppError(
          ErrorCode.CONFLICT,
          'Cannot disconnect account while posts are actively publishing',
        );
      }

      await socialAccountsRepository.moveScheduledPostsToDraftForAccount(accountId, userId, tx);
      await socialAccountsRepository.softDeleteAccount(accountId, userId, tx);
    });
  },
};
