import { Hono } from 'hono';
import { ErrorCode } from '@postpost/shared';
import { checkDbHealth } from '@/db/index';
import { apiKeysRoutes } from '@/features/api-keys/routes/index';
import { authRoutes } from '@/features/auth/routes/index';
import { postsRoutes } from '@/features/posts/routes/index';
import { socialAccountsRoutes } from '@/features/social-accounts/routes/index';
import { sendError, sendSuccess } from '@/lib/response';
import { corsMiddleware } from '@/middlewares/cors.middleware';
import { errorHandler } from '@/middlewares/errorHandler.middleware';
import { loggerMiddleware } from '@/middlewares/logger.middleware';
import { requestIdMiddleware } from '@/middlewares/requestId.middleware';
import type { AppEnv } from '@/types/context';

export function createApp(): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  app.use('*', requestIdMiddleware);
  app.use('*', loggerMiddleware);
  app.use('/api/*', corsMiddleware);

  app.get('/health/live', (c) => sendSuccess(c, { status: 'live' }));

  app.get('/health/ready', async (c) => {
    const ready = await checkDbHealth();
    if (!ready) {
      return c.json(
        {
          ok: false,
          error: {
            code: ErrorCode.INTERNAL_ERROR,
            message: 'Database not ready',
          },
        },
        503,
      );
    }
    return sendSuccess(c, { status: 'ready' });
  });

  const apiV1 = new Hono<AppEnv>();
  apiV1.route('/auth', authRoutes);
  apiV1.route('/social-accounts', socialAccountsRoutes);
  apiV1.route('/posts', postsRoutes);
  apiV1.route('/api-keys', apiKeysRoutes);

  app.route('/api/v1', apiV1);

  app.notFound((c) => sendError(c, ErrorCode.NOT_FOUND, 'Route not found'));
  app.onError(errorHandler);

  return app;
}
