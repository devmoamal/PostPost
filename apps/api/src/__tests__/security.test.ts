import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test';
import type { SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { ApiKeyScope, PostStatus, SocialPlatform, UserRole } from '@postpost/shared';
import { resetEnvCache } from '@/config/env.config';
import { apiKeys, sessions, users } from '@/db/schemas/index';
import { apiKeysRepository } from '@/features/api-keys/repositories/index';
import { authRepository } from '@/features/auth/repositories/index';
import { postsRepository } from '@/features/posts/repositories/index';
import { socialAccountsRepository } from '@/features/social-accounts/repositories/index';
import { sha256Hex } from '@/lib/crypto';
import { resetRateLimiters } from '@/middlewares/rateLimit.middleware';

interface InMemoryUser {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

interface InMemoryApiKey {
  id: string;
  userId: string;
  name: string;
  keyPrefix: string;
  keyHash: string;
  scopes: ApiKeyScope[];
  lastUsedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

interface InMemorySession {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  createdAt: Date;
}

const dialect = new PgDialect();

const store = {
  users: [] as InMemoryUser[],
  apiKeys: [] as InMemoryApiKey[],
  sessions: [] as InMemorySession[],
};

function resetStore(): void {
  store.users = [];
  store.apiKeys = [];
  store.sessions = [];
}

function buildMockDb() {
  return {
    select(_selection?: Record<string, unknown>) {
      let fromTable: unknown = null;
      let whereSql: SQL | undefined;

      const chain = {
        from(table: unknown) {
          fromTable = table;
          return chain;
        },
        innerJoin(_table: unknown, _on: unknown) {
          return chain;
        },
        where(expr: SQL | undefined) {
          whereSql = expr;
          return chain;
        },
        async limit(_n: number) {
          const compiled = whereSql ? dialect.sqlToQuery(whereSql) : { sql: '', params: [] };
          const sqlLower = compiled.sql.toLowerCase();

          if (fromTable === apiKeys) {
            const keyHash = String(compiled.params[0] ?? '');
            const checkKeyNotDeleted = sqlLower.includes('"api_keys"."deleted_at" is null');
            const checkUserNotDeleted = sqlLower.includes('"users"."deleted_at" is null');

            const matches: Array<Record<string, unknown>> = [];
            for (const key of store.apiKeys) {
              if (key.keyHash !== keyHash) continue;
              if (checkKeyNotDeleted && key.deletedAt !== null) continue;
              const user = store.users.find((u) => u.id === key.userId);
              if (!user) continue;
              if (checkUserNotDeleted && user.deletedAt !== null) continue;

              matches.push({
                apiKeyId: key.id,
                scopes: key.scopes,
                lastUsedAt: key.lastUsedAt,
                userId: user.id,
                email: user.email,
                name: user.name,
                role: user.role,
              });
            }
            return matches.slice(0, 1);
          }

          if (fromTable === sessions) {
            const tokenHash = String(compiled.params[0] ?? '');
            const nowParam = compiled.params[1];
            const cutoff = nowParam instanceof Date ? nowParam : new Date(String(nowParam));
            const checkExpiry = sqlLower.includes('"sessions"."expires_at" >');
            const checkUserNotDeleted = sqlLower.includes('"users"."deleted_at" is null');

            const matches: Array<Record<string, unknown>> = [];
            for (const session of store.sessions) {
              if (session.tokenHash !== tokenHash) continue;
              if (checkExpiry && session.expiresAt.getTime() <= cutoff.getTime()) continue;
              const user = store.users.find((u) => u.id === session.userId);
              if (!user) continue;
              if (checkUserNotDeleted && user.deletedAt !== null) continue;

              matches.push({
                userId: user.id,
                email: user.email,
                name: user.name,
                role: user.role,
              });
            }
            return matches.slice(0, 1);
          }

          return [];
        },
      };

      return chain;
    },
    update(_table: unknown) {
      return {
        set(_values: Record<string, unknown>) {
          return {
            where(_expr: unknown) {
              return Promise.resolve([]);
            },
          };
        },
      };
    },
    async transaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
      return fn(buildMockDb());
    },
  };
}

mock.module('@/db/index', () => ({
  getDb: () => buildMockDb(),
  connectDb: async () => buildMockDb(),
  checkDbHealth: async () => true,
  closeDb: async () => undefined,
}));

// Import createApp after mock.module so all routes resolve the mocked getDb
const { createApp } = await import('@/app/index');

const VALID_KEY_32 = Buffer.alloc(32, 9).toString('base64');
const USER_ID = '01900000-0000-7000-8000-000000000010';
const POST_ID = '01900000-0000-7000-8000-000000000020';
const ACCOUNT_ID = '01900000-0000-7000-8000-000000000030';
const RAW_API_KEY = 'pp_live_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const RAW_SESSION_TOKEN = 'session-token-1234567890abcdef';

function setupEnv(): void {
  process.env.NODE_ENV = 'test';
  process.env.APP_MODE = 'self-hosted';
  process.env.ALLOW_REGISTRATION = 'false';
  process.env.DATABASE_URL = 'postgres://postgres:postgres@localhost:5432/postpostapp';
  process.env.ENCRYPTION_KEY = `k1:${VALID_KEY_32}`;
  process.env.API_PUBLIC_URL = 'http://localhost:3000';
  process.env.WEB_ORIGIN = 'http://localhost:5173';
  process.env.X_CLIENT_ID = 'test-client';
  process.env.X_CLIENT_SECRET = 'test-secret';
  resetEnvCache();
}

function seedActiveUser(overrides: Partial<InMemoryUser> = {}): InMemoryUser {
  const now = new Date();
  const user: InMemoryUser = {
    id: USER_ID,
    email: 'owner@example.com',
    passwordHash: '$argon2id$v=19$m=65536,t=2,p=1$fakehash',
    name: 'Owner',
    role: UserRole.OWNER,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    ...overrides,
  };
  store.users.push(user);
  return user;
}

function seedApiKey(overrides: Partial<InMemoryApiKey> = {}): InMemoryApiKey {
  const now = new Date();
  const key: InMemoryApiKey = {
    id: '01900000-0000-7000-8000-000000000040',
    userId: USER_ID,
    name: 'Test Key',
    keyPrefix: RAW_API_KEY.slice(0, 12),
    keyHash: sha256Hex(RAW_API_KEY),
    scopes: [ApiKeyScope.POSTS_READ, ApiKeyScope.POSTS_WRITE, ApiKeyScope.POSTS_DELETE],
    lastUsedAt: now,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    ...overrides,
  };
  store.apiKeys.push(key);
  return key;
}

function seedSession(overrides: Partial<InMemorySession> = {}): InMemorySession {
  const now = new Date();
  const session: InMemorySession = {
    id: '01900000-0000-7000-8000-000000000050',
    userId: USER_ID,
    tokenHash: sha256Hex(RAW_SESSION_TOKEN),
    expiresAt: new Date(now.getTime() + 60 * 60 * 1000),
    createdAt: now,
    ...overrides,
  };
  store.sessions.push(session);
  return session;
}

describe('API security middleware (X-API-Key, CSRF, Rate Limit)', () => {
  const spies: Array<{ mockRestore: () => void }> = [];

  beforeEach(() => {
    setupEnv();
    resetStore();
    resetRateLimiters();

    spies.push(
      spyOn(postsRepository, 'listPaginated').mockResolvedValue({
        records: [],
        total: 0,
        counts: { scheduled: 0, draft: 0, published: 0, failed: 0 },
      }),
      spyOn(postsRepository, 'findByIdForUser').mockResolvedValue({
        post: {
          id: POST_ID,
          userId: USER_ID,
          socialAccountId: null,
          status: PostStatus.DRAFT,
          scheduledAt: null,
          publishedAt: null,
          claimedAt: null,
          claimToken: null,
          retryCount: 0,
          nextAttemptAt: null,
          lastError: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        },
        socialAccount: null,
        items: [],
      }),
      spyOn(postsRepository, 'softDeletePost').mockResolvedValue(true),
      spyOn(postsRepository, 'createPostWithItems').mockImplementation(async (postData) => ({
        id: POST_ID,
        userId: postData.userId,
        socialAccountId: postData.socialAccountId ?? null,
        status: postData.status,
        scheduledAt: postData.scheduledAt ?? null,
        publishedAt: postData.publishedAt ?? null,
        claimedAt: postData.claimedAt ?? null,
        claimToken: postData.claimToken ?? null,
        retryCount: postData.retryCount ?? 0,
        nextAttemptAt: postData.nextAttemptAt ?? null,
        lastError: postData.lastError ?? null,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      })),
      spyOn(socialAccountsRepository, 'findByIdForUser').mockResolvedValue(null),
      spyOn(apiKeysRepository, 'listByUserId').mockResolvedValue([]),
      spyOn(authRepository, 'findUserByEmail').mockResolvedValue(null),
      spyOn(authRepository, 'findUserById').mockImplementation(async (id: string) => {
        const u = store.users.find((user) => user.id === id && user.deletedAt === null);
        return u ?? null;
      }),
    );
  });

  afterEach(() => {
    for (const spy of spies.splice(0)) {
      spy.mockRestore();
    }
    resetRateLimiters();
    resetEnvCache();
  });

  describe('X-API-Key authentication & authorization', () => {
    test('returns 401 when X-API-Key header and session cookie are missing', async () => {
      const app = createApp();
      const res = await app.request('http://localhost/api/v1/posts', {
        method: 'GET',
      });

      expect(res.status).toBe(401);
      const body = (await res.json()) as { ok: boolean; error: { code: string } };
      expect(body.ok).toBe(false);
      expect(body.error.code).toBe('UNAUTHORIZED');
    });

    test('returns 401 when X-API-Key is revoked (deletedAt !== null)', async () => {
      seedActiveUser();
      seedApiKey({ deletedAt: new Date() });

      const app = createApp();
      const res = await app.request('http://localhost/api/v1/posts', {
        method: 'GET',
        headers: { 'X-API-Key': RAW_API_KEY },
      });

      expect(res.status).toBe(401);
      const body = (await res.json()) as { ok: boolean; error: { code: string } };
      expect(body.ok).toBe(false);
      expect(body.error.code).toBe('UNAUTHORIZED');
    });

    test('returns 401 when owning user is soft-deleted (users.deletedAt !== null)', async () => {
      seedActiveUser({ deletedAt: new Date() });
      seedApiKey({ deletedAt: null });

      const app = createApp();
      const res = await app.request('http://localhost/api/v1/posts', {
        method: 'GET',
        headers: { 'X-API-Key': RAW_API_KEY },
      });

      expect(res.status).toBe(401);
      const body = (await res.json()) as { ok: boolean; error: { code: string } };
      expect(body.ok).toBe(false);
      expect(body.error.code).toBe('UNAUTHORIZED');
    });

    test('returns 403 when X-API-Key lacks required scope (posts:delete vs posts:read)', async () => {
      seedActiveUser();
      seedApiKey({ scopes: [ApiKeyScope.POSTS_READ] });

      const app = createApp();

      const readRes = await app.request('http://localhost/api/v1/posts', {
        method: 'GET',
        headers: { 'X-API-Key': RAW_API_KEY },
      });
      expect(readRes.status).toBe(200);

      const deleteRes = await app.request(`http://localhost/api/v1/posts/${POST_ID}`, {
        method: 'DELETE',
        headers: { 'X-API-Key': RAW_API_KEY },
      });
      expect(deleteRes.status).toBe(403);
      const body = (await deleteRes.json()) as {
        ok: boolean;
        error: { code: string; message: string };
      };
      expect(body.ok).toBe(false);
      expect(body.error.code).toBe('FORBIDDEN');
      expect(body.error.message).toContain('posts:delete');
    });

    test('blocks X-API-Key with 403 on session-only endpoints (/api-keys, /x/connect, /change-password)', async () => {
      seedActiveUser();
      seedApiKey();

      const app = createApp();

      const apiKeysListRes = await app.request('http://localhost/api/v1/api-keys', {
        method: 'GET',
        headers: { 'X-API-Key': RAW_API_KEY },
      });
      expect(apiKeysListRes.status).toBe(403);

      const apiKeysCreateRes = await app.request('http://localhost/api/v1/api-keys', {
        method: 'POST',
        headers: {
          'X-API-Key': RAW_API_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: 'Should fail', scopes: [ApiKeyScope.POSTS_READ] }),
      });
      expect(apiKeysCreateRes.status).toBe(403);

      const xConnectRes = await app.request('http://localhost/api/v1/social-accounts/x/connect', {
        method: 'POST',
        headers: { 'X-API-Key': RAW_API_KEY },
      });
      expect(xConnectRes.status).toBe(403);

      const changePasswordRes = await app.request('http://localhost/api/v1/auth/change-password', {
        method: 'POST',
        headers: {
          'X-API-Key': RAW_API_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          currentPassword: 'old-password-123',
          newPassword: 'new-password-456',
        }),
      });
      expect(changePasswordRes.status).toBe(403);

      const disconnectRes = await app.request(
        `http://localhost/api/v1/social-accounts/${ACCOUNT_ID}`,
        {
          method: 'DELETE',
          headers: { 'X-API-Key': RAW_API_KEY },
        },
      );
      expect(disconnectRes.status).toBe(403);
    });
  });

  describe('CSRF Origin guard for pp_session', () => {
    test('rejects mutating pp_session request with mismatched Origin with 403', async () => {
      seedActiveUser();
      seedSession();

      const app = createApp();
      const res = await app.request('http://localhost/api/v1/posts', {
        method: 'POST',
        headers: {
          Cookie: `pp_session=${RAW_SESSION_TOKEN}`,
          Origin: 'https://attacker.example.com',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ items: ['CSRF attempt'] }),
      });

      expect(res.status).toBe(403);
      const body = (await res.json()) as {
        ok: boolean;
        error: { code: string; message: string };
      };
      expect(body.ok).toBe(false);
      expect(body.error.code).toBe('FORBIDDEN');
      expect(body.error.message).toContain('CSRF');
    });

    test('rejects mutating pp_session request when both Origin and Sec-Fetch-Site are missing or cross-site', async () => {
      seedActiveUser();
      seedSession();

      const app = createApp();

      const missingHeadersRes = await app.request('http://localhost/api/v1/posts', {
        method: 'POST',
        headers: {
          Cookie: `pp_session=${RAW_SESSION_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ items: ['Missing origin'] }),
      });
      expect(missingHeadersRes.status).toBe(403);

      const crossSiteRes = await app.request('http://localhost/api/v1/posts', {
        method: 'POST',
        headers: {
          Cookie: `pp_session=${RAW_SESSION_TOKEN}`,
          'Sec-Fetch-Site': 'cross-site',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ items: ['Cross site'] }),
      });
      expect(crossSiteRes.status).toBe(403);
    });

    test('allows mutating pp_session request when Origin matches WEB_ORIGIN', async () => {
      seedActiveUser();
      seedSession();

      const app = createApp();
      const res = await app.request('http://localhost/api/v1/posts', {
        method: 'POST',
        headers: {
          Cookie: `pp_session=${RAW_SESSION_TOKEN}`,
          Origin: 'http://localhost:5173',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ items: ['Valid draft post'] }),
      });

      expect(res.status).toBe(201);
      const body = (await res.json()) as { ok: boolean; data: { post: { id: string } } };
      expect(body.ok).toBe(true);
      expect(body.data.post.id).toBe(POST_ID);
    });

    test('allows mutating pp_session request with Sec-Fetch-Site: same-origin when Origin is absent', async () => {
      seedActiveUser();
      seedSession();

      const app = createApp();
      const res = await app.request('http://localhost/api/v1/posts', {
        method: 'POST',
        headers: {
          Cookie: `pp_session=${RAW_SESSION_TOKEN}`,
          'Sec-Fetch-Site': 'same-origin',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ items: ['Same-origin draft'] }),
      });

      expect(res.status).toBe(201);
    });

    test('rejects soft-deleted user on pp_session with 401', async () => {
      seedActiveUser({ deletedAt: new Date() });
      seedSession();

      const app = createApp();
      const res = await app.request('http://localhost/api/v1/auth/me', {
        method: 'GET',
        headers: {
          Cookie: `pp_session=${RAW_SESSION_TOKEN}`,
        },
      });

      expect(res.status).toBe(401);
    });
  });

  describe('Rate limiter middleware', () => {
    test('authRateLimit returns 429 with Retry-After after 10 requests/min', async () => {
      const app = createApp();

      for (let i = 0; i < 10; i += 1) {
        const res = await app.request('http://localhost/api/v1/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'user@example.com', password: 'password123' }),
        });
        expect(res.status).toBe(401);
      }

      const limitedRes = await app.request('http://localhost/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'user@example.com', password: 'password123' }),
      });

      expect(limitedRes.status).toBe(429);
      const retryAfter = limitedRes.headers.get('retry-after');
      expect(retryAfter).not.toBeNull();
      expect(Number(retryAfter)).toBeGreaterThanOrEqual(1);

      const body = (await limitedRes.json()) as {
        ok: boolean;
        error: { code: string; details?: { retryAfterSeconds?: number } };
      };
      expect(body.ok).toBe(false);
      expect(body.error.code).toBe('RATE_LIMITED');
      expect(body.error.details?.retryAfterSeconds).toBeGreaterThanOrEqual(1);
    });

    test('userMutateRateLimit returns 429 with Retry-After after 60 mutating requests/min', async () => {
      seedActiveUser();
      seedSession();

      const app = createApp();
      for (let i = 0; i < 60; i += 1) {
        const res = await app.request('http://localhost/api/v1/posts', {
          method: 'POST',
          headers: {
            Cookie: `pp_session=${RAW_SESSION_TOKEN}`,
            Origin: 'http://localhost:5173',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ items: [`Draft ${i}`] }),
        });
        expect(res.status).toBe(201);
      }

      const limitedRes = await app.request('http://localhost/api/v1/posts', {
        method: 'POST',
        headers: {
          Cookie: `pp_session=${RAW_SESSION_TOKEN}`,
          Origin: 'http://localhost:5173',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ items: ['Draft 61'] }),
      });

      expect(limitedRes.status).toBe(429);
      const retryAfter = limitedRes.headers.get('retry-after');
      expect(retryAfter).not.toBeNull();
      expect(Number(retryAfter)).toBeGreaterThanOrEqual(1);
    });
  });
});
