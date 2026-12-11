import { Hono } from 'hono';
import { ApiKeyScope } from '@postpost/shared';
import {
  createPostSchema,
  deletePostQuerySchema,
  listPostsQuerySchema,
  postIdParamSchema,
  updatePostSchema,
} from '@/features/posts/schemas/index';
import { postsService } from '@/features/posts/services/index';
import { sendSuccess } from '@/lib/response';
import { getAuthUser, requireAuth, requireScope } from '@/middlewares/auth.middleware';
import { userMutateRateLimit } from '@/middlewares/rateLimit.middleware';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '@/middlewares/validate.middleware';
import type { AppEnv } from '@/types/context';

export const postsRoutes = new Hono<AppEnv>();

postsRoutes.use('*', requireAuth);

postsRoutes.get(
  '/',
  requireScope(ApiKeyScope.POSTS_READ),
  validateQuery(listPostsQuerySchema),
  async (c) => {
    const user = getAuthUser(c);
    const query = c.req.valid('query');
    const result = await postsService.listPosts(user.id, query);
    return sendSuccess(c, result);
  },
);

postsRoutes.get(
  '/:id',
  requireScope(ApiKeyScope.POSTS_READ),
  validateParams(postIdParamSchema),
  async (c) => {
    const user = getAuthUser(c);
    const { id } = c.req.valid('param');
    const post = await postsService.getPost(user.id, id);
    return sendSuccess(c, { post });
  },
);

postsRoutes.post(
  '/',
  requireScope(ApiKeyScope.POSTS_WRITE),
  userMutateRateLimit,
  validateBody(createPostSchema),
  async (c) => {
    const user = getAuthUser(c);
    const body = c.req.valid('json');
    const result = await postsService.createPost(user.id, body);
    return sendSuccess(c, { post: result.post }, result.statusCode);
  },
);

postsRoutes.patch(
  '/:id',
  requireScope(ApiKeyScope.POSTS_WRITE),
  userMutateRateLimit,
  validateParams(postIdParamSchema),
  validateBody(updatePostSchema),
  async (c) => {
    const user = getAuthUser(c);
    const { id } = c.req.valid('param');
    const body = c.req.valid('json');
    const post = await postsService.updatePost(user.id, id, body);
    return sendSuccess(c, { post });
  },
);

postsRoutes.post(
  '/:id/publish',
  requireScope(ApiKeyScope.POSTS_WRITE),
  userMutateRateLimit,
  validateParams(postIdParamSchema),
  async (c) => {
    const user = getAuthUser(c);
    const { id } = c.req.valid('param');
    const result = await postsService.publishPostNow(user.id, id);
    return sendSuccess(c, { post: result.post }, result.statusCode);
  },
);

postsRoutes.post(
  '/:id/cancel',
  requireScope(ApiKeyScope.POSTS_WRITE),
  userMutateRateLimit,
  validateParams(postIdParamSchema),
  async (c) => {
    const user = getAuthUser(c);
    const { id } = c.req.valid('param');
    const post = await postsService.cancelScheduledPost(user.id, id);
    return sendSuccess(c, { post });
  },
);

postsRoutes.delete(
  '/:id',
  requireScope(ApiKeyScope.POSTS_DELETE),
  userMutateRateLimit,
  validateParams(postIdParamSchema),
  validateQuery(deletePostQuerySchema),
  async (c) => {
    const user = getAuthUser(c);
    const { id } = c.req.valid('param');
    const { deleteRemote } = c.req.valid('query');
    await postsService.deletePost(user.id, id, deleteRemote);
    return sendSuccess(c, { deleted: true });
  },
);
