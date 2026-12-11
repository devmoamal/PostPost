import type { MiddlewareHandler } from 'hono';
import { cors } from 'hono/cors';
import { getEnv } from '@/config/env.config';
import type { AppEnv } from '@/types/context';

export const corsMiddleware: MiddlewareHandler<AppEnv> = (c, next) => {
  const webOrigin = getEnv().WEB_ORIGIN;
  const handler = cors({
    origin: (origin) => (origin === webOrigin ? origin : undefined),
    credentials: true,
    allowHeaders: ['Content-Type', 'X-API-Key'],
    allowMethods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    maxAge: 600,
  });
  return handler(c, next);
};
