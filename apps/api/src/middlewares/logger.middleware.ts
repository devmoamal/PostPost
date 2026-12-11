import type { MiddlewareHandler } from 'hono';
import { logger } from '@/lib/logger';
import type { AppEnv } from '@/types/context';

export const loggerMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  const start = performance.now();
  await next();
  const durationMs = Math.round((performance.now() - start) * 100) / 100;
  const user = c.get('user');

  logger.info(
    {
      requestId: c.get('requestId'),
      method: c.req.method,
      path: c.req.path,
      status: c.res.status,
      durationMs,
      userId: user?.id ?? null,
    },
    'HTTP request completed',
  );
};
