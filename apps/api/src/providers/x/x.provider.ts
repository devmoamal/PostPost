import { SocialPlatform } from '@postpost/shared';
import { getEnv } from '@/config/env.config';
import {
  type ExternalProfile,
  type OAuthTokenSet,
  ProviderCallError,
  type PublishThreadItemInput,
  type PublishThreadResult,
  type RateLimitInfo,
  type SocialProvider,
} from '@/providers/types';

const X_AUTHORIZE_URL = 'https://x.com/i/oauth2/authorize';
const X_SCOPES = ['tweet.read', 'tweet.write', 'users.read', 'offline.access'];
const HTTP_TIMEOUT_MS = 15_000;

interface XTokenResponse {
  token_type?: string;
  expires_in?: number;
  access_token?: string;
  scope?: string;
  refresh_token?: string;
  error?: string;
  error_description?: string;
}

interface XUserMeResponse {
  data?: {
    id?: string;
    name?: string;
    username?: string;
    profile_image_url?: string;
  };
  detail?: string;
  title?: string;
  errors?: Array<{ message?: string }>;
}

interface XCreateTweetResponse {
  data?: {
    id?: string;
    text?: string;
  };
  detail?: string;
  title?: string;
  errors?: Array<{ message?: string }>;
}

interface XDeleteTweetResponse {
  data?: {
    deleted?: boolean;
  };
  detail?: string;
  title?: string;
  errors?: Array<{ message?: string }>;
}

function parseIntHeader(headers: Headers, name: string): number | undefined {
  const raw = headers.get(name);
  if (!raw) {
    return undefined;
  }
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : undefined;
}

function parseEpochHeader(headers: Headers, name: string): Date | undefined {
  const epochSeconds = parseIntHeader(headers, name);
  if (epochSeconds === undefined || epochSeconds <= 0) {
    return undefined;
  }
  return new Date(epochSeconds * 1000);
}

function parseRateLimitHeaders(headers: Headers): RateLimitInfo | undefined {
  const info: RateLimitInfo = {};
  const user24hRemaining = parseIntHeader(headers, 'x-user-limit-24hour-remaining');
  const user24hResetAt = parseEpochHeader(headers, 'x-user-limit-24hour-reset');
  const app24hRemaining = parseIntHeader(headers, 'x-app-limit-24hour-remaining');
  const app24hResetAt = parseEpochHeader(headers, 'x-app-limit-24hour-reset');
  const windowRemaining = parseIntHeader(headers, 'x-rate-limit-remaining');
  const windowResetAt = parseEpochHeader(headers, 'x-rate-limit-reset');
  const retryAfterSeconds = parseIntHeader(headers, 'retry-after');

  if (user24hRemaining !== undefined) info.user24hRemaining = user24hRemaining;
  if (user24hResetAt !== undefined) info.user24hResetAt = user24hResetAt;
  if (app24hRemaining !== undefined) info.app24hRemaining = app24hRemaining;
  if (app24hResetAt !== undefined) info.app24hResetAt = app24hResetAt;
  if (windowRemaining !== undefined) info.windowRemaining = windowRemaining;
  if (windowResetAt !== undefined) info.windowResetAt = windowResetAt;
  if (retryAfterSeconds !== undefined) info.retryAfterSeconds = retryAfterSeconds;

  return Object.keys(info).length > 0 ? info : undefined;
}

async function safeReadJson<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function extractXErrorMessage(
  body: { detail?: string; title?: string; error?: string; error_description?: string; errors?: Array<{ message?: string }> } | null,
  fallback: string,
): string {
  if (!body) {
    return fallback;
  }
  if (body.error_description) {
    return body.error_description;
  }
  if (body.detail) {
    return body.detail;
  }
  const firstErr = body.errors?.[0]?.message;
  if (firstErr) {
    return firstErr;
  }
  if (body.title) {
    return body.title;
  }
  if (body.error) {
    return body.error;
  }
  return fallback;
}

function buildBasicAuthHeader(): string {
  const env = getEnv();
  const encoded = Buffer.from(`${env.X_CLIENT_ID}:${env.X_CLIENT_SECRET}`, 'utf8').toString('base64');
  return `Basic ${encoded}`;
}

async function performFetch(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Network request to X failed';
    throw new ProviderCallError({
      status: 0,
      code: 'NETWORK_ERROR',
      message,
    });
  }
}

export class XProvider implements SocialProvider {
  readonly platform = SocialPlatform.X;

  buildAuthUrl(input: { state: string; codeChallenge: string; redirectUri: string }): string {
    const env = getEnv();
    const url = new URL(X_AUTHORIZE_URL);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('client_id', env.X_CLIENT_ID);
    url.searchParams.set('redirect_uri', input.redirectUri);
    url.searchParams.set('scope', X_SCOPES.join(' '));
    url.searchParams.set('state', input.state);
    url.searchParams.set('code_challenge', input.codeChallenge);
    url.searchParams.set('code_challenge_method', 'S256');
    return url.toString();
  }

  async exchangeCode(input: {
    code: string;
    codeVerifier: string;
    redirectUri: string;
  }): Promise<OAuthTokenSet> {
    const env = getEnv();
    const params = new URLSearchParams({
      grant_type: 'authorization_code',
      code: input.code,
      redirect_uri: input.redirectUri,
      code_verifier: input.codeVerifier,
      client_id: env.X_CLIENT_ID,
    });

    const res = await performFetch(`${env.X_API_BASE_URL}/2/oauth2/token`, {
      method: 'POST',
      headers: {
        Authorization: buildBasicAuthHeader(),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });

    const body = await safeReadJson<XTokenResponse>(res);
    if (!res.ok || !body?.access_token) {
      const msg = extractXErrorMessage(body, `X OAuth token exchange failed (${res.status})`);
      throw new ProviderCallError({
        status: res.status,
        code: body?.error === 'invalid_grant' ? 'INVALID_GRANT' : 'OAUTH_ERROR',
        message: msg,
        isInvalidGrant: body?.error === 'invalid_grant' || res.status === 401,
      });
    }

    return {
      accessToken: body.access_token,
      refreshToken: body.refresh_token ?? null,
      expiresIn: typeof body.expires_in === 'number' ? body.expires_in : null,
      scopes: body.scope ? body.scope.split(/\s+/).filter((s) => s.length > 0) : X_SCOPES,
    };
  }

  async refreshAccessToken(refreshToken: string): Promise<OAuthTokenSet> {
    const env = getEnv();
    const params = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: env.X_CLIENT_ID,
    });

    const res = await performFetch(`${env.X_API_BASE_URL}/2/oauth2/token`, {
      method: 'POST',
      headers: {
        Authorization: buildBasicAuthHeader(),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });

    const body = await safeReadJson<XTokenResponse>(res);
    if (!res.ok || !body?.access_token) {
      const isInvalidGrant =
        res.status === 401 || (res.status === 400 && body?.error === 'invalid_grant');
      const msg = extractXErrorMessage(body, `X OAuth token refresh failed (${res.status})`);
      throw new ProviderCallError({
        status: res.status,
        code: isInvalidGrant ? 'INVALID_GRANT' : 'OAUTH_REFRESH_ERROR',
        message: msg,
        isInvalidGrant,
      });
    }

    return {
      accessToken: body.access_token,
      refreshToken: body.refresh_token ?? refreshToken,
      expiresIn: typeof body.expires_in === 'number' ? body.expires_in : null,
      scopes: body.scope ? body.scope.split(/\s+/).filter((s) => s.length > 0) : X_SCOPES,
    };
  }

  async getProfile(accessToken: string): Promise<ExternalProfile> {
    const env = getEnv();
    const url = `${env.X_API_BASE_URL}/2/users/me?user.fields=profile_image_url,name,username`;
    const res = await performFetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    const body = await safeReadJson<XUserMeResponse>(res);
    if (!res.ok || !body?.data?.id || !body.data.username) {
      const msg = extractXErrorMessage(body, `Failed to fetch X user profile (${res.status})`);
      throw new ProviderCallError({
        status: res.status,
        code: res.status === 401 ? 'AUTH_ERROR' : 'PROFILE_ERROR',
        message: msg,
      });
    }

    return {
      providerAccountId: body.data.id,
      username: body.data.username,
      displayName: body.data.name ?? body.data.username,
      avatarUrl: body.data.profile_image_url ?? null,
    };
  }

  async publishThread(input: {
    accessToken: string;
    items: PublishThreadItemInput[];
    onItemPublished: (itemId: string, externalPostId: string) => Promise<void>;
  }): Promise<PublishThreadResult> {
    const env = getEnv();
    const publishedItems: PublishThreadResult['publishedItems'] = [];
    let previousTweetId: string | null = null;
    let lastRateLimit: RateLimitInfo | undefined;

    for (const item of input.items) {
      // Skip already-published items on partial-thread retry while preserving reply chain
      if (item.externalPostId !== null) {
        previousTweetId = item.externalPostId;
        continue;
      }

      const payload: {
        text: string;
        reply?: { in_reply_to_tweet_id: string };
      } = {
        text: item.content,
      };
      if (previousTweetId !== null) {
        payload.reply = { in_reply_to_tweet_id: previousTweetId };
      }

      const res = await performFetch(`${env.X_API_BASE_URL}/2/tweets`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${input.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const rateLimit = parseRateLimitHeaders(res.headers);
      if (rateLimit !== undefined) {
        lastRateLimit = rateLimit;
      }

      const body = await safeReadJson<XCreateTweetResponse>(res);
      if (!res.ok || !body?.data?.id) {
        const msg = extractXErrorMessage(body, `X tweet publish failed (${res.status})`);
        throw new ProviderCallError({
          status: res.status,
          code: res.status === 429 ? 'RATE_LIMITED' : res.status === 401 ? 'AUTH_ERROR' : 'PUBLISH_ERROR',
          message: msg,
          ...(rateLimit !== undefined ? { rateLimit } : {}),
        });
      }

      const externalPostId = body.data.id;
      await input.onItemPublished(item.id, externalPostId);
      previousTweetId = externalPostId;
      publishedItems.push({
        itemId: item.id,
        externalPostId,
        publishedAt: new Date(),
      });
    }

    return {
      publishedItems,
      ...(lastRateLimit !== undefined ? { rateLimit: lastRateLimit } : {}),
    };
  }

  async deletePost(input: {
    accessToken: string;
    externalPostId: string;
  }): Promise<'deleted' | 'not_found'> {
    const env = getEnv();
    const url = `${env.X_API_BASE_URL}/2/tweets/${encodeURIComponent(input.externalPostId)}`;
    const res = await performFetch(url, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${input.accessToken}`,
      },
    });

    if (res.status === 404) {
      return 'not_found';
    }

    const body = await safeReadJson<XDeleteTweetResponse>(res);
    if (!res.ok) {
      const rateLimit = parseRateLimitHeaders(res.headers);
      const msg = extractXErrorMessage(body, `X tweet delete failed (${res.status})`);
      throw new ProviderCallError({
        status: res.status,
        code: res.status === 401 ? 'AUTH_ERROR' : 'DELETE_ERROR',
        message: msg,
        ...(rateLimit !== undefined ? { rateLimit } : {}),
      });
    }

    return 'deleted';
  }
}
