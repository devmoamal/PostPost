import type { Context, MiddlewareHandler } from 'hono';
import { ErrorCode } from '@postpost/shared';
import { getEnv } from '@/config/env.config';
import { AppError } from '@/lib/errors';
import type { AppEnv } from '@/types/context';

const MUTATING_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);
const ALLOWED_FETCH_SITES = new Set(['same-origin', 'none']);

/**
 * Verifies Origin or Sec-Fetch-Site on session-authenticated mutating requests.
 */
export function assertCsrfForSession(c: Context<AppEnv>): void {
  if (!MUTATING_METHODS.has(c.req.method.toUpperCase())) {
    return;
  }

  const origin = c.req.header('origin');
  if (origin !== undefined) {
    const webOrigin = getEnv().WEB_ORIGIN;
    if (origin !== webOrigin) {
      throw new AppError(ErrorCode.FORBIDDEN, 'CSRF origin mismatch');
    }
    return;
  }

  const secFetchSite = c.req.header('sec-fetch-site')?.toLowerCase();
  if (secFetchSite && ALLOWED_FETCH_SITES.has(secFetchSite)) {
    return;
  }

  throw new AppError(ErrorCode.FORBIDDEN, 'Missing Origin or valid Sec-Fetch-Site header');
}

export const csrfMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (c.get('authMethod') === 'session') {
    assertCsrfForSession(c);
  }
  await next();
};
