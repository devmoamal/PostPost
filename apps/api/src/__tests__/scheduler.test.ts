import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test';
import { AccountStatus, PostStatus, SocialPlatform } from '@postpost/shared';
import { resetEnvCache } from '@/config/env.config';
import type { PostItemRow, PostRow, SocialAccountRow } from '@/db/schemas/index';
import { authRepository } from '@/features/auth/repositories/index';
import { postsRepository } from '@/features/posts/repositories/index';
import { authRoutes } from '@/features/auth/routes/index';
import { clearProviderOverrides, setProviderOverride } from '@/providers/registry';
import { ProviderCallError, type SocialProvider } from '@/providers/types';
import { tokenManager } from '@/providers/x/tokenManager';
import { runSchedulerTick } from '@/workers/scheduler.worker';

void authRoutes;

const VALID_KEY_32 = Buffer.alloc(32, 13).toString('base64');
const USER_ID = '01900000-0000-7000-8000-000000000001';
const ACCOUNT_ID = '01900000-0000-7000-8000-000000000201';
const POST_ID = '01900000-0000-7000-8000-000000000301';

function setupTestEnv(): void {
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL = 'postgres://postgres:postgres@localhost:5432/postpostapp';
  process.env.ENCRYPTION_KEY = `k1:${VALID_KEY_32}`;
  process.env.API_PUBLIC_URL = 'http://localhost:3000';
  process.env.WEB_ORIGIN = 'http://localhost:5173';
  process.env.X_CLIENT_ID = 'test-client';
  process.env.X_CLIENT_SECRET = 'test-secret';
  resetEnvCache();
}

function makeAccount(): SocialAccountRow {
  const now = new Date();
  return {
    id: ACCOUNT_ID,
    userId: USER_ID,
    provider: SocialPlatform.X,
    providerAccountId: 'x-acct-1',
    username: 'scheduler_user',
    displayName: 'Scheduler User',
    avatarUrl: null,
    accessTokenEncrypted: 'encrypted-access',
    refreshTokenEncrypted: 'encrypted-refresh',
    tokenExpiresAt: new Date(now.getTime() + 3600_000),
    scopes: ['tweet.read', 'tweet.write', 'users.read', 'offline.access'],
    status: AccountStatus.ACTIVE,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
}

function makePost(overrides: Partial<PostRow> = {}): PostRow {
  const now = new Date();
  return {
    id: POST_ID,
    userId: USER_ID,
    socialAccountId: ACCOUNT_ID,
    status: PostStatus.SCHEDULED,
    scheduledAt: new Date(now.getTime() - 10_000),
    publishedAt: null,
    claimedAt: null,
    claimToken: null,
    retryCount: 0,
    nextAttemptAt: null,
    lastError: null,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    ...overrides,
  };
}

function makePostItem(overrides: Partial<PostItemRow> = {}): PostItemRow {
  const now = new Date();
  return {
    id: '01900000-0000-7000-8000-000000000401',
    postId: POST_ID,
    position: 0,
    content: 'Scheduled post content',
    externalPostId: null,
    publishedAt: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('Scheduler worker (runSchedulerTick)', () => {
  let postsStore: PostRow[] = [];
  let itemsStore: PostItemRow[] = [];
  let accountStore: SocialAccountRow = makeAccount();
  let completeClaimCalls: Array<{ postId: string; claimToken: string; status?: PostStatus }> = [];
  let heartbeatCalls: Array<{ postId: string; claimToken: string }> = [];
  const spies: Array<{ mockRestore: () => void }> = [];

  beforeEach(() => {
    setupTestEnv();
    postsStore = [];
    itemsStore = [];
    accountStore = makeAccount();
    completeClaimCalls = [];
    heartbeatCalls = [];

    spies.push(
      spyOn(authRepository, 'pruneExpiredSessions').mockResolvedValue(0),
      spyOn(postsRepository, 'atomicRecoverStuckPublishingPosts').mockImplementation(
        async (staleMinutes, recoveryClaimToken) => {
          const now = new Date();
          const cutoff = new Date(now.getTime() - staleMinutes * 60 * 1000);
          const recovered: PostRow[] = [];
          for (const post of postsStore) {
            const hasItems = itemsStore.some((item) => item.postId === post.id);
            if (
              post.deletedAt === null &&
              post.status === PostStatus.PUBLISHING &&
              post.claimedAt !== null &&
              post.claimedAt.getTime() < cutoff.getTime() &&
              hasItems
            ) {
              post.claimedAt = now;
              post.claimToken = recoveryClaimToken;
              post.updatedAt = now;
              recovered.push({ ...post });
            }
          }
          return recovered;
        },
      ),
      spyOn(postsRepository, 'findItemsByPostId').mockImplementation(async (postId) =>
        itemsStore
          .filter((item) => item.postId === postId)
          .sort((a, b) => a.position - b.position)
          .map((item) => ({ ...item })),
      ),
      spyOn(postsRepository, 'atomicClaimDueScheduledPosts').mockImplementation(
        async (limit, claimToken) => {
          const now = new Date();
          const claimed: PostRow[] = [];
          for (const post of postsStore) {
            if (claimed.length >= limit) break;
            if (
              post.deletedAt === null &&
              post.status === PostStatus.SCHEDULED &&
              post.scheduledAt !== null &&
              post.scheduledAt.getTime() <= now.getTime() &&
              (post.nextAttemptAt === null || post.nextAttemptAt.getTime() <= now.getTime())
            ) {
              post.status = PostStatus.PUBLISHING;
              post.claimedAt = now;
              post.claimToken = claimToken;
              post.updatedAt = now;
              claimed.push({ ...post });
            }
          }
          return claimed;
        },
      ),
      spyOn(postsRepository, 'findByIdInternal').mockImplementation(async (postId) => {
        const post = postsStore.find((p) => p.id === postId && p.deletedAt === null);
        if (!post) return null;
        return {
          post: { ...post },
          socialAccount:
            post.socialAccountId === accountStore.id ? { ...accountStore } : null,
          items: itemsStore
            .filter((item) => item.postId === post.id)
            .sort((a, b) => a.position - b.position)
            .map((item) => ({ ...item })),
        };
      }),
      spyOn(postsRepository, 'markPostItemPublished').mockImplementation(
        async (itemId, externalPostId, publishedAt) => {
          const item = itemsStore.find((it) => it.id === itemId);
          if (item) {
            item.externalPostId = externalPostId;
            item.publishedAt = publishedAt;
            item.updatedAt = publishedAt;
          }
        },
      ),
      spyOn(postsRepository, 'heartbeatClaimedPost').mockImplementation(
        async (postId, claimToken) => {
          heartbeatCalls.push({ postId, claimToken });
          const post = postsStore.find(
            (p) =>
              p.id === postId &&
              p.claimToken === claimToken &&
              p.status === PostStatus.PUBLISHING,
          );
          if (post) {
            post.claimedAt = new Date();
          }
        },
      ),
      spyOn(postsRepository, 'completeClaimedPost').mockImplementation(
        async (postId, claimToken, data) => {
          completeClaimCalls.push({
            postId,
            claimToken,
            ...(data.status !== undefined ? { status: data.status } : {}),
          });
          const post = postsStore.find(
            (p) =>
              p.id === postId &&
              p.claimToken === claimToken &&
              p.status === PostStatus.PUBLISHING,
          );
          if (!post) {
            return null;
          }
          Object.assign(post, data, { updatedAt: new Date() });
          return { ...post };
        },
      ),
      spyOn(tokenManager, 'withAccountTokenRetry').mockImplementation(
        async (_accountId, operation) => operation('mock-valid-access-token'),
      ),
    );
  });

  afterEach(() => {
    for (const spy of spies.splice(0)) {
      spy.mockRestore();
    }
    clearProviderOverrides();
    resetEnvCache();
  });

  test('publishes due scheduled post via SocialProvider & tokenManager and transitions to published checking claim_token', async () => {
    postsStore.push(makePost());
    itemsStore.push(
      makePostItem({ id: 'item-1', position: 0, content: 'First item', externalPostId: 'ext-1' }),
      makePostItem({ id: 'item-2', position: 1, content: 'Second item', externalPostId: null }),
    );

    const publishedInputs: Array<{
      accessToken: string;
      items: Array<{ id: string; content: string; externalPostId: string | null }>;
    }> = [];

    const mockProvider: SocialProvider = {
      platform: SocialPlatform.X,
      buildAuthUrl: () => 'https://x.com/i/oauth2/authorize',
      exchangeCode: async () => {
        throw new Error('Unused');
      },
      refreshAccessToken: async () => {
        throw new Error('Unused');
      },
      getProfile: async () => {
        throw new Error('Unused');
      },
      publishThread: async (input) => {
        publishedInputs.push({ accessToken: input.accessToken, items: input.items });
        await input.onItemPublished('item-2', 'ext-2');
        return {
          publishedItems: [
            { itemId: 'item-2', externalPostId: 'ext-2', publishedAt: new Date() },
          ],
        };
      },
      deletePost: async () => 'deleted',
    };
    setProviderOverride(SocialPlatform.X, mockProvider);

    await runSchedulerTick();

    expect(publishedInputs).toHaveLength(1);
    expect(publishedInputs[0]?.accessToken).toBe('mock-valid-access-token');
    expect(publishedInputs[0]?.items).toEqual([
      { id: 'item-1', content: 'First item', externalPostId: 'ext-1' },
      { id: 'item-2', content: 'Second item', externalPostId: null },
    ]);

    expect(completeClaimCalls).toHaveLength(1);
    expect(completeClaimCalls[0]?.claimToken).toBeTruthy();
    expect(completeClaimCalls[0]?.status).toBe(PostStatus.PUBLISHED);
    expect(heartbeatCalls).toEqual([
      { postId: POST_ID, claimToken: completeClaimCalls[0]!.claimToken },
    ]);

    const updatedPost = postsStore[0]!;
    expect(updatedPost.status).toBe(PostStatus.PUBLISHED);
    expect(updatedPost.claimToken).toBeNull();
    expect(updatedPost.claimedAt).toBeNull();
    expect(updatedPost.publishedAt).toBeInstanceOf(Date);
    expect(updatedPost.lastError).toBeNull();
    expect(itemsStore[1]?.externalPostId).toBe('ext-2');
  });

  test('24h rate limit error marks post failed immediately with RATE_LIMIT_EXHAUSTED and reset time', async () => {
    postsStore.push(makePost({ retryCount: 0 }));
    itemsStore.push(makePostItem());

    const resetAt = new Date(Date.now() + 8 * 60 * 60 * 1000);
    const mockProvider: SocialProvider = {
      platform: SocialPlatform.X,
      buildAuthUrl: () => '',
      exchangeCode: async () => {
        throw new Error('Unused');
      },
      refreshAccessToken: async () => {
        throw new Error('Unused');
      },
      getProfile: async () => {
        throw new Error('Unused');
      },
      publishThread: async () => {
        throw new ProviderCallError({
          status: 429,
          code: 'RATE_LIMITED',
          message: 'Too Many Requests',
          rateLimit: {
            user24hRemaining: 0,
            user24hResetAt: resetAt,
          },
        });
      },
      deletePost: async () => 'deleted',
    };
    setProviderOverride(SocialPlatform.X, mockProvider);

    await runSchedulerTick();

    const updatedPost = postsStore[0]!;
    expect(updatedPost.status).toBe(PostStatus.FAILED);
    expect(updatedPost.retryCount).toBe(0);
    expect(updatedPost.claimToken).toBeNull();
    expect(updatedPost.lastError).toContain('RATE_LIMIT_EXHAUSTED');
    expect(updatedPost.lastError).toContain(resetAt.toISOString());
  });

  test('transient 5xx and short 429 rate limit increment retryCount with nextAttemptAt up to 3 retries, then mark failed', async () => {
    postsStore.push(makePost({ retryCount: 0 }));
    itemsStore.push(makePostItem());

    let mode: '503' | '429_short' = '503';
    const mockProvider: SocialProvider = {
      platform: SocialPlatform.X,
      buildAuthUrl: () => '',
      exchangeCode: async () => {
        throw new Error('Unused');
      },
      refreshAccessToken: async () => {
        throw new Error('Unused');
      },
      getProfile: async () => {
        throw new Error('Unused');
      },
      publishThread: async () => {
        if (mode === '429_short') {
          throw new ProviderCallError({
            status: 429,
            code: 'RATE_LIMITED',
            message: 'Short burst limit',
            rateLimit: {
              windowRemaining: 0,
              retryAfterSeconds: 180,
            },
          });
        }
        throw new ProviderCallError({
          status: 503,
          code: 'HTTP_503',
          message: 'Upstream X unavailable',
        });
      },
      deletePost: async () => 'deleted',
    };
    setProviderOverride(SocialPlatform.X, mockProvider);

    // Retry 1 (retryCount 0 -> 1, 503)
    const before1 = Date.now();
    await runSchedulerTick();
    expect(postsStore[0]?.status).toBe(PostStatus.SCHEDULED);
    expect(postsStore[0]?.retryCount).toBe(1);
    expect(postsStore[0]?.nextAttemptAt).not.toBeNull();
    expect(postsStore[0]!.nextAttemptAt!.getTime()).toBeGreaterThanOrEqual(before1 + 59_000);

    // Retry 2 (retryCount 1 -> 2, short 429 with retryAfterSeconds=180 > 120s backoff)
    postsStore[0]!.nextAttemptAt = new Date(Date.now() - 1000);
    mode = '429_short';
    const before2 = Date.now();
    await runSchedulerTick();
    expect(postsStore[0]?.status).toBe(PostStatus.SCHEDULED);
    expect(postsStore[0]?.retryCount).toBe(2);
    expect(postsStore[0]!.nextAttemptAt!.getTime()).toBeGreaterThanOrEqual(before2 + 179_000);

    // Retry 3 (retryCount 2 -> 3, 503)
    postsStore[0]!.nextAttemptAt = new Date(Date.now() - 1000);
    mode = '503';
    const before3 = Date.now();
    await runSchedulerTick();
    expect(postsStore[0]?.status).toBe(PostStatus.SCHEDULED);
    expect(postsStore[0]?.retryCount).toBe(3);
    expect(postsStore[0]!.nextAttemptAt!.getTime()).toBeGreaterThanOrEqual(before3 + 239_000);

    // Attempt 4 (retryCount is already 3 -> transitions to FAILED)
    postsStore[0]!.nextAttemptAt = new Date(Date.now() - 1000);
    await runSchedulerTick();
    expect(postsStore[0]?.status).toBe(PostStatus.FAILED);
    expect(postsStore[0]?.retryCount).toBe(3);
    expect(postsStore[0]?.lastError).toBe('Upstream X unavailable');
  });

  test('stuck-job recovery handles publishing jobs >5min old cleanly (partial vs all-published vs max-retries)', async () => {
    const sixMinutesAgo = new Date(Date.now() - 6 * 60 * 1000);
    const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000);

    const postAllPublishedId = '01900000-0000-7000-8000-000000000311';
    const postIncompleteRetryId = '01900000-0000-7000-8000-000000000312';
    const postMaxRetriesId = '01900000-0000-7000-8000-000000000313';
    const postFreshLeaseId = '01900000-0000-7000-8000-000000000314';

    postsStore.push(
      makePost({
        id: postAllPublishedId,
        status: PostStatus.PUBLISHING,
        claimedAt: sixMinutesAgo,
        claimToken: 'old-token-1',
        retryCount: 0,
      }),
      makePost({
        id: postIncompleteRetryId,
        status: PostStatus.PUBLISHING,
        claimedAt: sixMinutesAgo,
        claimToken: 'old-token-2',
        retryCount: 1,
      }),
      makePost({
        id: postMaxRetriesId,
        status: PostStatus.PUBLISHING,
        claimedAt: sixMinutesAgo,
        claimToken: 'old-token-3',
        retryCount: 3,
      }),
      makePost({
        id: postFreshLeaseId,
        status: PostStatus.PUBLISHING,
        claimedAt: twoMinutesAgo,
        claimToken: 'fresh-token-4',
        retryCount: 0,
      }),
    );

    itemsStore.push(
      makePostItem({
        id: 'item-a',
        postId: postAllPublishedId,
        position: 0,
        externalPostId: 'tweet-already-sent',
      }),
      makePostItem({
        id: 'item-b',
        postId: postIncompleteRetryId,
        position: 0,
        externalPostId: null,
      }),
      makePostItem({
        id: 'item-c',
        postId: postMaxRetriesId,
        position: 0,
        externalPostId: null,
      }),
      makePostItem({
        id: 'item-d',
        postId: postFreshLeaseId,
        position: 0,
        externalPostId: null,
      }),
    );

    await runSchedulerTick();

    const recoveredAllPublished = postsStore.find((p) => p.id === postAllPublishedId)!;
    expect(recoveredAllPublished.status).toBe(PostStatus.PUBLISHED);
    expect(recoveredAllPublished.claimToken).toBeNull();
    expect(recoveredAllPublished.publishedAt).toBeInstanceOf(Date);

    const recoveredIncomplete = postsStore.find((p) => p.id === postIncompleteRetryId)!;
    expect(recoveredIncomplete.status).toBe(PostStatus.SCHEDULED);
    expect(recoveredIncomplete.retryCount).toBe(2);
    expect(recoveredIncomplete.nextAttemptAt).toBeInstanceOf(Date);
    expect(recoveredIncomplete.lastError).toBe('Publishing lease expired');
    expect(recoveredIncomplete.claimToken).toBeNull();

    const recoveredMaxRetries = postsStore.find((p) => p.id === postMaxRetriesId)!;
    expect(recoveredMaxRetries.status).toBe(PostStatus.FAILED);
    expect(recoveredMaxRetries.lastError).toBe('Publishing lease expired after maximum retries');
    expect(recoveredMaxRetries.claimToken).toBeNull();

    const freshLease = postsStore.find((p) => p.id === postFreshLeaseId)!;
    expect(freshLease.status).toBe(PostStatus.PUBLISHING);
    expect(freshLease.claimToken).toBe('fresh-token-4');
  });
});
