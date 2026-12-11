import { z } from 'zod';

export {
  createPostSchema,
  updatePostSchema,
  listPostsQuerySchema,
  type CreatePostInput,
  type UpdatePostInput,
  type ListPostsQuery,
} from '@postpost/shared';

export const postIdParamSchema = z.object({
  id: z.string().uuid(),
});

export const deletePostQuerySchema = z.object({
  deleteRemote: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => value === 'true'),
});

export type PostIdParam = z.infer<typeof postIdParamSchema>;
export type DeletePostQuery = z.infer<typeof deletePostQuerySchema>;
