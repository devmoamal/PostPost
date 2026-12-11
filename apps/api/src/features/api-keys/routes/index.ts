import { Hono } from 'hono';
import {
  apiKeyIdParamSchema,
  createApiKeySchema,
} from '@/features/api-keys/schemas/index';
import { apiKeysService } from '@/features/api-keys/services/index';
import { sendSuccess } from '@/lib/response';
import { getAuthUser, requireSessionOnly } from '@/middlewares/auth.middleware';
import { userMutateRateLimit } from '@/middlewares/rateLimit.middleware';
import { validateBody, validateParams } from '@/middlewares/validate.middleware';
import type { AppEnv } from '@/types/context';

export const apiKeysRoutes = new Hono<AppEnv>();

apiKeysRoutes.use('*', requireSessionOnly);

apiKeysRoutes.get('/', async (c) => {
  const user = getAuthUser(c);
  const items = await apiKeysService.listKeys(user.id);
  return sendSuccess(c, { items });
});

apiKeysRoutes.post('/', userMutateRateLimit, validateBody(createApiKeySchema), async (c) => {
  const user = getAuthUser(c);
  const body = c.req.valid('json');
  const result = await apiKeysService.createKey(user.id, body);
  return sendSuccess(c, result, 201);
});

apiKeysRoutes.delete(
  '/:id',
  userMutateRateLimit,
  validateParams(apiKeyIdParamSchema),
  async (c) => {
    const user = getAuthUser(c);
    const { id } = c.req.valid('param');
    await apiKeysService.revokeKey(user.id, id);
    return sendSuccess(c, { revoked: true });
  },
);
