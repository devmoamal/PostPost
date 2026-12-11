import type { MiddlewareHandler } from 'hono';
import type { AppEnv } from '@/types/context';

const MAX_REQUEST_ID_LENGTH = 128;

export const requestIdMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  const incoming = c.req.header('x-request-id')?.trim();
  const requestId =
    incoming && incoming.length > 0 && incoming.length <= MAX_REQUEST_ID_LENGTH
      ? incoming
      : Bun.randomUUIDv7();

  c.set('requestId', requestId);
  c.set('user', null);
  c.set('authMethod', null);
  c.set('apiKeyScopes', null);
  c.header('X-Request-Id', requestId);

  await next();
};
