export const SOCIAL_PLATFORMS = ['x'] as const;
export const SocialPlatform = {
  X: 'x',
} as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export const POST_STATUSES = [
  'draft',
  'scheduled',
  'publishing',
  'published',
  'failed',
] as const;
export const PostStatus = {
  DRAFT: 'draft',
  SCHEDULED: 'scheduled',
  PUBLISHING: 'publishing',
  PUBLISHED: 'published',
  FAILED: 'failed',
} as const;
export type PostStatus = (typeof POST_STATUSES)[number];

export const ACCOUNT_STATUSES = ['active', 'expired', 'revoked'] as const;
export const AccountStatus = {
  ACTIVE: 'active',
  EXPIRED: 'expired',
  REVOKED: 'revoked',
} as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const APP_MODES = ['saas', 'self-hosted'] as const;
export const AppMode = {
  SAAS: 'saas',
  SELF_HOSTED: 'self-hosted',
} as const;
export type AppMode = (typeof APP_MODES)[number];

export const USER_ROLES = ['owner', 'member'] as const;
export const UserRole = {
  OWNER: 'owner',
  MEMBER: 'member',
} as const;
export type UserRole = (typeof USER_ROLES)[number];

export const API_KEY_SCOPES = [
  'posts:read',
  'posts:write',
  'posts:delete',
] as const;
export const ApiKeyScope = {
  POSTS_READ: 'posts:read',
  POSTS_WRITE: 'posts:write',
  POSTS_DELETE: 'posts:delete',
} as const;
export type ApiKeyScope = (typeof API_KEY_SCOPES)[number];

export const ERROR_CODES = [
  'VALIDATION_ERROR',
  'UNAUTHORIZED',
  'FORBIDDEN',
  'REGISTRATION_DISABLED',
  'NOT_FOUND',
  'INVALID_STATE_TRANSITION',
  'CONFLICT',
  'RATE_LIMITED',
  'SOCIAL_ACCOUNT_REAUTH_REQUIRED',
  'PROVIDER_ERROR',
  'INTERNAL_ERROR',
] as const;
export const ErrorCode = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  REGISTRATION_DISABLED: 'REGISTRATION_DISABLED',
  NOT_FOUND: 'NOT_FOUND',
  INVALID_STATE_TRANSITION: 'INVALID_STATE_TRANSITION',
  CONFLICT: 'CONFLICT',
  RATE_LIMITED: 'RATE_LIMITED',
  SOCIAL_ACCOUNT_REAUTH_REQUIRED: 'SOCIAL_ACCOUNT_REAUTH_REQUIRED',
  PROVIDER_ERROR: 'PROVIDER_ERROR',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export const ERROR_HTTP_STATUS: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  REGISTRATION_DISABLED: 403,
  NOT_FOUND: 404,
  INVALID_STATE_TRANSITION: 409,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  SOCIAL_ACCOUNT_REAUTH_REQUIRED: 422,
  PROVIDER_ERROR: 502,
  INTERNAL_ERROR: 500,
};
