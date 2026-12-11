import { z } from 'zod';
import { API_KEY_SCOPES, POST_STATUSES } from '../enums/index';
import { isValidTweetContent } from '../utils/tweetLength';

// Auth schemas
export const registerSchema = z.object({
  email: z
    .string()
    .trim()
    .email()
    .max(255)
    .transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(128),
  name: z.string().trim().min(1).max(100),
  setupToken: z.string().trim().min(1).optional(),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email()
    .max(255)
    .transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(128),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8).max(128),
});

// Post schemas
export const postItemContentSchema = z
  .string()
  .refine((value) => isValidTweetContent(value), {
    message: 'Post item must be between 1 and 280 weighted characters',
  });

export const createPostSchema = z
  .object({
    socialAccountId: z.string().uuid().nullable().optional(),
    items: z.array(postItemContentSchema).min(1).max(25),
    scheduledAt: z.string().datetime({ offset: true }).optional(),
    publishNow: z.boolean().optional(),
  })
  .refine((data) => !(data.scheduledAt !== undefined && data.publishNow === true), {
    message: 'scheduledAt and publishNow are mutually exclusive',
    path: ['scheduledAt'],
  });

export const updatePostSchema = z
  .object({
    socialAccountId: z.string().uuid().nullable().optional(),
    items: z.array(postItemContentSchema).min(1).max(25).optional(),
    scheduledAt: z.string().datetime({ offset: true }).nullable().optional(),
    status: z.enum(['draft', 'scheduled']).optional(),
  })
  .refine(
    (data) =>
      !(data.status === 'draft' && data.scheduledAt !== undefined && data.scheduledAt !== null),
    {
      message: 'scheduledAt cannot be set when status is draft',
      path: ['scheduledAt'],
    },
  );

export const listPostsQuerySchema = z.object({
  status: z.enum(POST_STATUSES).optional(),
  socialAccountId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// API key schemas
export const createApiKeySchema = z.object({
  name: z.string().trim().min(1).max(64),
  scopes: z
    .array(z.enum(API_KEY_SCOPES))
    .min(1)
    .transform((scopes) => Array.from(new Set(scopes))),
});

// MCP tool input schemas
export const listPostsToolSchema = z.object({
  status: z.enum(POST_STATUSES).optional().describe('Filter posts by status'),
  socialAccountId: z
    .string()
    .uuid()
    .optional()
    .describe('Filter posts by connected social account ID'),
  page: z.number().int().min(1).default(1).describe('Page number (1-indexed)'),
  limit: z.number().int().min(1).max(100).default(20).describe('Items per page (max 100)'),
});

export const publishPostToolSchema = z.object({
  socialAccountId: z
    .string()
    .uuid()
    .describe('ID of the connected social account to publish from'),
  items: z
    .array(postItemContentSchema)
    .min(1)
    .max(25)
    .describe('Post content items (1 item for a single post, 2-25 items for a thread)'),
});

export const schedulePostToolSchema = z.object({
  socialAccountId: z
    .string()
    .uuid()
    .describe('ID of the connected social account to schedule for'),
  items: z
    .array(postItemContentSchema)
    .min(1)
    .max(25)
    .describe('Post content items (1 item for a single post, 2-25 items for a thread)'),
  scheduledAt: z
    .string()
    .datetime({ offset: true })
    .describe('ISO 8601 timestamp with timezone offset (e.g. 2026-12-12T15:00:00Z)'),
});

export const cancelScheduledPostToolSchema = z.object({
  postId: z.string().uuid().describe('ID of the scheduled post to cancel back to draft'),
});

export const deletePublishedPostToolSchema = z.object({
  postId: z
    .string()
    .uuid()
    .describe('ID of the published post to delete remotely and locally'),
});

// Inferred types
export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type CreatePostInput = z.infer<typeof createPostSchema>;
export type UpdatePostInput = z.infer<typeof updatePostSchema>;
export type ListPostsQuery = z.infer<typeof listPostsQuerySchema>;
export type CreateApiKeyInput = z.infer<typeof createApiKeySchema>;
export type ListPostsToolInput = z.infer<typeof listPostsToolSchema>;
export type PublishPostToolInput = z.infer<typeof publishPostToolSchema>;
export type SchedulePostToolInput = z.infer<typeof schedulePostToolSchema>;
export type CancelScheduledPostToolInput = z.infer<typeof cancelScheduledPostToolSchema>;
export type DeletePublishedPostToolInput = z.infer<typeof deletePublishedPostToolSchema>;
