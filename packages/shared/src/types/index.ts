import type {
  AccountStatus,
  ApiKeyScope,
  AppMode,
  ErrorCode,
  PostStatus,
  SocialPlatform,
  UserRole,
} from '../enums/index';

export interface ApiSuccess<T> {
  ok: true;
  data: T;
}

export interface ApiErrorDetail {
  code: ErrorCode;
  message: string;
  details?: Record<string, unknown>;
}

export interface ApiError {
  ok: false;
  error: ApiErrorDetail;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedData<T> {
  items: T[];
  meta: PaginationMeta;
}

export interface AuthConfigDto {
  appMode: AppMode;
  registrationOpen: boolean;
  hasOwner: boolean;
  setupTokenRequired: boolean;
  mcpPublicUrl: string;
}

export interface UserDto {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

export interface SocialAccountDto {
  id: string;
  userId: string;
  provider: SocialPlatform;
  providerAccountId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  scopes: string[];
  status: AccountStatus;
  tokenExpiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ConnectUrlDto {
  authorizeUrl: string;
}

export interface PostItemDto {
  id: string;
  postId: string;
  position: number;
  content: string;
  externalPostId: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PostSocialAccountDto {
  id: string;
  provider: SocialPlatform;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  status: AccountStatus;
  isDisconnected: boolean;
}

export interface PostDto {
  id: string;
  userId: string;
  socialAccountId: string | null;
  socialAccount: PostSocialAccountDto | null;
  status: PostStatus;
  scheduledAt: string | null;
  publishedAt: string | null;
  retryCount: number;
  nextAttemptAt: string | null;
  lastError: string | null;
  items: PostItemDto[];
  createdAt: string;
  updatedAt: string;
}

export interface PostCountsDto {
  scheduled: number;
  draft: number;
  published: number;
  failed: number;
}

export interface PaginatedPostsDto extends PaginatedData<PostDto> {
  counts: PostCountsDto;
}

export interface ApiKeyDto {
  id: string;
  userId: string;
  name: string;
  keyPrefix: string;
  scopes: ApiKeyScope[];
  lastUsedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateApiKeyResponseDto {
  apiKey: ApiKeyDto;
  secret: string;
}
