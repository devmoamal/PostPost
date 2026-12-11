import type { Context, MiddlewareHandler } from 'hono';
import { getCookie } from 'hono/cookie';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { type ApiKeyScope, ErrorCode } from '@postpost/shared';
import { getDb } from '@/db/index';
import { apiKeys, sessions, users } from '@/db/schemas/index';
import { sha256Hex } from '@/lib/crypto';
import { AppError } from '@/lib/errors';
import { logger } from '@/lib/logger';
import { assertCsrfForSession } from '@/middlewares/csrf.middleware';
import type { AppEnv, AuthUser } from '@/types/context';

export const SESSION_COOKIE_NAME = 'pp_session';
const LAST_USED_UPDATE_INTERVAL_MS = 60_000;

async function authenticateWithApiKey(c: Context<AppEnv>, rawKey: string): Promise<void> {
  const keyHash = sha256Hex(rawKey);
  const db = getDb();

  const rows = await db
    .select({
      apiKeyId: apiKeys.id,
      scopes: apiKeys.scopes,
      lastUsedAt: apiKeys.lastUsedAt,
      userId: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
    })
    .from(apiKeys)
    .innerJoin(users, eq(apiKeys.userId, users.id))
    .where(and(eq(apiKeys.keyHash, keyHash), isNull(apiKeys.deletedAt), isNull(users.deletedAt)))
    .limit(1);

  const match = rows[0];
  if (!match) {
    throw new AppError(ErrorCode.UNAUTHORIZED, 'Invalid API key');
  }

  c.set('user', {
    id: match.userId,
    email: match.email,
    name: match.name,
    role: match.role,
  });
  c.set('authMethod', 'api_key');
  c.set('apiKeyScopes', match.scopes);

  const now = new Date();
  if (
    match.lastUsedAt === null ||
    now.getTime() - match.lastUsedAt.getTime() > LAST_USED_UPDATE_INTERVAL_MS
  ) {
    void db
      .update(apiKeys)
      .set({ lastUsedAt: now })
      .where(eq(apiKeys.id, match.apiKeyId))
      .catch((err) => {
        logger.warn({ err, apiKeyId: match.apiKeyId }, 'Failed to update api_keys.last_used_at');
      });
  }
}

async function authenticateWithSession(c: Context<AppEnv>, rawToken: string): Promise<void> {
  const tokenHash = sha256Hex(rawToken);
  const db = getDb();
  const now = new Date();

  const rows = await db
    .select({
      userId: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(
      and(
        eq(sessions.tokenHash, tokenHash),
        gt(sessions.expiresAt, now),
        isNull(users.deletedAt),
      ),
    )
    .limit(1);

  const match = rows[0];
  if (!match) {
    throw new AppError(ErrorCode.UNAUTHORIZED, 'Invalid or expired session');
  }

  c.set('user', {
    id: match.userId,
    email: match.email,
    name: match.name,
    role: match.role,
  });
  c.set('authMethod', 'session');
  c.set('apiKeyScopes', null);

  assertCsrfForSession(c);
}

async function resolveAuth(c: Context<AppEnv>): Promise<void> {
  const apiKey = c.req.header('x-api-key')?.trim();
  if (apiKey) {
    await authenticateWithApiKey(c, apiKey);
    return;
  }

  const sessionToken = getCookie(c, SESSION_COOKIE_NAME);
  if (sessionToken) {
    await authenticateWithSession(c, sessionToken);
    return;
  }

  throw new AppError(ErrorCode.UNAUTHORIZED, 'Authentication required');
}

export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  await resolveAuth(c);
  await next();
};

export const requireSessionOnly: MiddlewareHandler<AppEnv> = async (c, next) => {
  await resolveAuth(c);
  if (c.get('authMethod') !== 'session') {
    throw new AppError(ErrorCode.FORBIDDEN, 'Web session authentication required');
  }
  await next();
};

export function requireScope(scope: ApiKeyScope): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    if (c.get('authMethod') === 'api_key') {
      const scopes = c.get('apiKeyScopes') ?? [];
      if (!scopes.includes(scope)) {
        throw new AppError(ErrorCode.FORBIDDEN, `Missing required API key scope: ${scope}`);
      }
    }
    await next();
  };
}

/**
 * Extracts the authenticated user from context or throws UNAUTHORIZED.
 */
export function getAuthUser(c: Context<AppEnv>): AuthUser {
  const user = c.get('user');
  if (!user) {
    throw new AppError(ErrorCode.UNAUTHORIZED, 'Authentication required');
  }
  return user;
}
