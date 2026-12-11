import { ErrorCode, PostStatus } from '@postpost/shared';
import { postsRepository } from '@/features/posts/repositories/index';
import { AppError } from '@/lib/errors';
import { logger } from '@/lib/logger';
import { getProvider } from '@/providers/registry';
import { ProviderCallError } from '@/providers/types';
import { tokenManager } from '@/providers/x/tokenManager';

const MAX_RETRIES = 3;
const LONG_RATE_LIMIT_THRESHOLD_MS = 15 * 60 * 1000;
const BASE_RETRY_BACKOFF_MS = 60_000;

const accountLockQueues = new Map<string, Promise<void>>();
const activeBackgroundPublishes = new Set<Promise<void>>();

/**
 * Serializes publish executions per socialAccountId (concurrency limit = 1).
 */
export async function withAccountConcurrencyLock<T>(
  socialAccountId: string,
  task: () => Promise<T>,
): Promise<T> {
  const previous = accountLockQueues.get(socialAccountId) ?? Promise.resolve();
  let releaseCurrent!: () => void;
  const currentGate = new Promise<void>((resolve) => {
    releaseCurrent = resolve;
  });

  const chained = previous.catch(() => undefined).then(() => currentGate);
  accountLockQueues.set(socialAccountId, chained);

  await previous.catch(() => undefined);
  try {
    return await task();
  } finally {
    releaseCurrent();
    if (accountLockQueues.get(socialAccountId) === chained) {
      accountLockQueues.delete(socialAccountId);
    }
  }
}

export interface ExecutePublishOutcome {
  outcome: 'published' | 'scheduled_retry' | 'failed';
  errorCode?: ErrorCode;
  message?: string;
}

export async function executeClaimedPostPublish(
  postId: string,
  claimToken: string,
  options: { allowRetry: boolean },
): Promise<ExecutePublishOutcome> {
  const record = await postsRepository.findByIdInternal(postId);
  if (!record || record.post.claimToken !== claimToken || record.post.status !== PostStatus.PUBLISHING) {
    return {
      outcome: 'failed',
      errorCode: ErrorCode.INVALID_STATE_TRANSITION,
      message: 'Post claim is no longer valid',
    };
  }

  const { post, items, socialAccount } = record;
  if (!post.socialAccountId || !socialAccount || socialAccount.deletedAt !== null) {
    const message = 'Social account is missing or disconnected';
    await postsRepository.completeClaimedPost(post.id, claimToken, {
      status: PostStatus.FAILED,
      lastError: message,
      claimedAt: null,
      claimToken: null,
    });
    return {
      outcome: 'failed',
      errorCode: ErrorCode.SOCIAL_ACCOUNT_REAUTH_REQUIRED,
      message,
    };
  }

  const accountId = post.socialAccountId;
  const threadItems = items.map((item) => ({
    id: item.id,
    content: item.content,
    externalPostId: item.externalPostId,
  }));

  return withAccountConcurrencyLock(accountId, async (): Promise<ExecutePublishOutcome> => {
    try {
      const provider = getProvider(socialAccount.provider);
      await tokenManager.withAccountTokenRetry(accountId, (accessToken) =>
        provider.publishThread({
          accessToken,
          items: threadItems.map((entry) => ({ ...entry })),
          onItemPublished: async (itemId, externalPostId) => {
            const target = threadItems.find((entry) => entry.id === itemId);
            if (target) {
              target.externalPostId = externalPostId;
            }
            await postsRepository.markPostItemPublished(itemId, externalPostId, new Date());
            await postsRepository.heartbeatClaimedPost(post.id, claimToken);
          },
        }),
      );

      await postsRepository.completeClaimedPost(post.id, claimToken, {
        status: PostStatus.PUBLISHED,
        publishedAt: new Date(),
        claimedAt: null,
        claimToken: null,
        nextAttemptAt: null,
        lastError: null,
      });

      return { outcome: 'published' };
    } catch (err) {
      if (err instanceof AppError && err.code === ErrorCode.SOCIAL_ACCOUNT_REAUTH_REQUIRED) {
        await postsRepository.completeClaimedPost(post.id, claimToken, {
          status: PostStatus.FAILED,
          lastError: err.message,
          claimedAt: null,
          claimToken: null,
        });
        return {
          outcome: 'failed',
          errorCode: ErrorCode.SOCIAL_ACCOUNT_REAUTH_REQUIRED,
          message: err.message,
        };
      }

      if (err instanceof ProviderCallError) {
        if (err.status === 400 || err.status === 401 || err.status === 403) {
          await postsRepository.completeClaimedPost(post.id, claimToken, {
            status: PostStatus.FAILED,
            lastError: err.message,
            claimedAt: null,
            claimToken: null,
          });
          return {
            outcome: 'failed',
            errorCode:
              err.status === 401
                ? ErrorCode.SOCIAL_ACCOUNT_REAUTH_REQUIRED
                : ErrorCode.PROVIDER_ERROR,
            message: err.message,
          };
        }

        if (err.status === 429) {
          const rate = err.rateLimit;
          const userExhausted = rate?.user24hRemaining === 0;
          const appExhausted = rate?.app24hRemaining === 0;
          const resetAt =
            rate?.user24hResetAt ?? rate?.app24hResetAt ?? rate?.windowResetAt;
          const resetDelayMs =
            rate?.retryAfterSeconds !== undefined
              ? rate.retryAfterSeconds * 1000
              : resetAt !== undefined
                ? Math.max(0, resetAt.getTime() - Date.now())
                : BASE_RETRY_BACKOFF_MS;

          if (userExhausted || appExhausted || resetDelayMs > LONG_RATE_LIMIT_THRESHOLD_MS) {
            const resetLabel = resetAt ? resetAt.toISOString() : 'unknown reset time';
            const message = `RATE_LIMIT_EXHAUSTED: ${err.message} (resets at ${resetLabel})`;
            await postsRepository.completeClaimedPost(post.id, claimToken, {
              status: PostStatus.FAILED,
              lastError: message,
              claimedAt: null,
              claimToken: null,
            });
            return {
              outcome: 'failed',
              errorCode: ErrorCode.PROVIDER_ERROR,
              message,
            };
          }

          if (options.allowRetry && post.retryCount < MAX_RETRIES) {
            const delayMs = Math.max(BASE_RETRY_BACKOFF_MS * 2 ** post.retryCount, resetDelayMs);
            await postsRepository.completeClaimedPost(post.id, claimToken, {
              status: PostStatus.SCHEDULED,
              retryCount: post.retryCount + 1,
              nextAttemptAt: new Date(Date.now() + delayMs),
              lastError: err.message,
              claimedAt: null,
              claimToken: null,
            });
            return {
              outcome: 'scheduled_retry',
              errorCode: ErrorCode.PROVIDER_ERROR,
              message: err.message,
            };
          }
        }

        if (err.isTransient && options.allowRetry && post.retryCount < MAX_RETRIES) {
          const delayMs = BASE_RETRY_BACKOFF_MS * 2 ** post.retryCount;
          await postsRepository.completeClaimedPost(post.id, claimToken, {
            status: PostStatus.SCHEDULED,
            retryCount: post.retryCount + 1,
            nextAttemptAt: new Date(Date.now() + delayMs),
            lastError: err.message,
            claimedAt: null,
            claimToken: null,
          });
          return {
            outcome: 'scheduled_retry',
            errorCode: ErrorCode.PROVIDER_ERROR,
            message: err.message,
          };
        }

        await postsRepository.completeClaimedPost(post.id, claimToken, {
          status: PostStatus.FAILED,
          lastError: err.message,
          claimedAt: null,
          claimToken: null,
        });
        return {
          outcome: 'failed',
          errorCode: ErrorCode.PROVIDER_ERROR,
          message: err.message,
        };
      }

      const message = err instanceof Error ? err.message : 'Unexpected publishing error';
      logger.error({ err, postId }, 'Unexpected error during claimed post publish');
      await postsRepository.completeClaimedPost(post.id, claimToken, {
        status: PostStatus.FAILED,
        lastError: message,
        claimedAt: null,
        claimToken: null,
      });
      return {
        outcome: 'failed',
        errorCode: ErrorCode.PROVIDER_ERROR,
        message,
      };
    }
  });
}

export function dispatchBackgroundPublish(postId: string, claimToken: string): void {
  const job = executeClaimedPostPublish(postId, claimToken, { allowRetry: true })
    .then(() => undefined)
    .catch((err) => {
      logger.error({ err, postId }, 'Background publish dispatch failed');
    })
    .finally(() => {
      activeBackgroundPublishes.delete(job);
    });

  activeBackgroundPublishes.add(job);
}

export async function drainBackgroundPublishes(): Promise<void> {
  if (activeBackgroundPublishes.size === 0) {
    return;
  }
  await Promise.allSettled([...activeBackgroundPublishes]);
}
