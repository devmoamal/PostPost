import { createHash } from 'node:crypto';
import type { MiddlewareHandler } from 'hono';
import { ErrorCode, type UserDto } from '@postpost/shared';
import { apiRequest } from '@/lib/apiClient';

const AUTH_CACHE_TTL_MS = 30_000;

interface CachedAuthEntry {
  user: UserDto;
  expiresAt: number;
}

export interface McpAppVariables {
  apiKey: string;
  user: UserDto;
}

export interface McpAppEnv {
  Variables: McpAppVariables;
}

const authCache = new Map<string, CachedAuthEntry>();

function hashApiKey(rawKey: string): string {
  return createHash('sha256').update(rawKey, 'utf8').digest('hex');
}

export function evictApiKeyCache(rawKey: string): void {
  authCache.delete(hashApiKey(rawKey));
}

export function clearApiKeyCache(): void {
  authCache.clear();
}

export const apiKeyAuthMiddleware: MiddlewareHandler<McpAppEnv> = async (c, next) => {
  const apiKey = c.req.header('x-api-key')?.trim();
  if (!apiKey) {
    return c.json(
      {
        ok: false,
        error: {
          code: ErrorCode.UNAUTHORIZED,
          message: 'Missing X-API-Key header',
        },
      },
      401,
    );
  }

  const keyHash = hashApiKey(apiKey);
  const cached = authCache.get(keyHash);
  if (cached && cached.expiresAt > Date.now()) {
    c.set('apiKey', apiKey);
    c.set('user', cached.user);
    await next();
    return;
  }

  authCache.delete(keyHash);

  const result = await apiRequest<{ user: UserDto }>('/api/v1/auth/me', {
    method: 'GET',
    apiKey,
  });

  if (!result.payload.ok) {
    if (result.status === 401 || result.payload.error.code === ErrorCode.UNAUTHORIZED) {
      authCache.delete(keyHash);
      return c.json(
        {
          ok: false,
          error: {
            code: ErrorCode.UNAUTHORIZED,
            message: result.payload.error.message,
          },
        },
        401,
      );
    }

    return c.json(
      {
        ok: false,
        error: result.payload.error,
      },
      502,
    );
  }

  authCache.set(keyHash, {
    user: result.payload.data.user,
    expiresAt: Date.now() + AUTH_CACHE_TTL_MS,
  });

  // Prevent unbounded cache growth
  if (authCache.size > 5_000) {
    const now = Date.now();
    for (const [k, entry] of authCache.entries()) {
      if (entry.expiresAt <= now) {
        authCache.delete(k);
      }
    }
  }

  c.set('apiKey', apiKey);
  c.set('user', result.payload.data.user);
  await next();
};
