import type { SocialPlatform } from '@postpost/shared';

export interface OAuthTokenSet {
  accessToken: string;
  refreshToken: string | null;
  expiresIn: number | null;
  scopes: string[];
}

export interface ExternalProfile {
  providerAccountId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface RateLimitInfo {
  user24hRemaining?: number;
  user24hResetAt?: Date;
  app24hRemaining?: number;
  app24hResetAt?: Date;
  windowRemaining?: number;
  windowResetAt?: Date;
  retryAfterSeconds?: number;
}

export interface PublishThreadItemInput {
  id: string;
  content: string;
  externalPostId: string | null;
}

export interface PublishedThreadItem {
  itemId: string;
  externalPostId: string;
  publishedAt: Date;
}

export interface PublishThreadResult {
  publishedItems: PublishedThreadItem[];
  rateLimit?: RateLimitInfo;
}

export class ProviderCallError extends Error {
  readonly status: number;
  readonly code: string;
  readonly isInvalidGrant: boolean;
  readonly isAuthError: boolean;
  readonly isTransient: boolean;
  readonly rateLimit?: RateLimitInfo;

  constructor(params: {
    status: number;
    code: string;
    message: string;
    isInvalidGrant?: boolean;
    rateLimit?: RateLimitInfo;
  }) {
    super(params.message);
    this.name = 'ProviderCallError';
    this.status = params.status;
    this.code = params.code;
    this.isInvalidGrant = params.isInvalidGrant ?? false;
    this.isAuthError = params.status === 401;
    this.isTransient = params.status === 0 || params.status >= 500;
    if (params.rateLimit !== undefined) {
      this.rateLimit = params.rateLimit;
    }
  }
}

export interface SocialProvider {
  readonly platform: SocialPlatform;
  buildAuthUrl(input: { state: string; codeChallenge: string; redirectUri: string }): string;
  exchangeCode(input: {
    code: string;
    codeVerifier: string;
    redirectUri: string;
  }): Promise<OAuthTokenSet>;
  refreshAccessToken(refreshToken: string): Promise<OAuthTokenSet>;
  getProfile(accessToken: string): Promise<ExternalProfile>;
  publishThread(input: {
    accessToken: string;
    items: PublishThreadItemInput[];
    onItemPublished: (itemId: string, externalPostId: string) => Promise<void>;
  }): Promise<PublishThreadResult>;
  deletePost(input: { accessToken: string; externalPostId: string }): Promise<'deleted' | 'not_found'>;
  // TODO(x-paid-tier): Media upload (images/video) when paid/v2 media access is enabled
  // TODO(x-paid-tier): Fetch mentions, replies, and inbox conversations
  // TODO(x-paid-tier): Sync timeline & post engagement analytics (likes, reposts, impressions)
  // TODO(x-paid-tier): Search & quote-tweet monitoring
  // TODO(x-paid-tier): Direct messages automation
}
