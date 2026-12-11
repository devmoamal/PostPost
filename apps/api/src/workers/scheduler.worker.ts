import { PostStatus } from '@postpost/shared';
import { getEnv } from '@/config/env.config';
import { authRepository } from '@/features/auth/repositories/index';
import { postsRepository } from '@/features/posts/repositories/index';
import {
  drainBackgroundPublishes,
  executeClaimedPostPublish,
} from '@/features/posts/services/publisher';
import { logger } from '@/lib/logger';

const STUCK_LEASE_MINUTES = 5;
const CLAIM_BATCH_LIMIT = 10;
const MAX_RETRIES = 3;
const BASE_BACKOFF_MS = 60_000;
const SESSION_CLEANUP_INTERVAL_MS = 60 * 60 * 1000;

let schedulerRunning = false;
let pollTimer: ReturnType<typeof setTimeout> | null = null;
let inFlightTick: Promise<void> | null = null;
let lastSessionCleanupAt = 0;

async function recoverStuckPublishingPosts(): Promise<void> {
  const recoveryClaimToken = Bun.randomUUIDv7();
  const stuckPosts = await postsRepository.atomicRecoverStuckPublishingPosts(
    STUCK_LEASE_MINUTES,
    recoveryClaimToken,
  );

  for (const post of stuckPosts) {
    try {
      const items = await postsRepository.findItemsByPostId(post.id);
      const allPublished =
        items.length > 0 && items.every((item) => item.externalPostId !== null);

      if (allPublished) {
        await postsRepository.completeClaimedPost(post.id, recoveryClaimToken, {
          status: PostStatus.PUBLISHED,
          publishedAt: new Date(),
          claimedAt: null,
          claimToken: null,
          nextAttemptAt: null,
          lastError: null,
        });
        continue;
      }

      if (post.retryCount < MAX_RETRIES) {
        const backoffMs = BASE_BACKOFF_MS * 2 ** post.retryCount;
        await postsRepository.completeClaimedPost(post.id, recoveryClaimToken, {
          status: PostStatus.SCHEDULED,
          retryCount: post.retryCount + 1,
          nextAttemptAt: new Date(Date.now() + backoffMs),
          lastError: 'Publishing lease expired',
          claimedAt: null,
          claimToken: null,
        });
        continue;
      }

      await postsRepository.completeClaimedPost(post.id, recoveryClaimToken, {
        status: PostStatus.FAILED,
        lastError: 'Publishing lease expired after maximum retries',
        claimedAt: null,
        claimToken: null,
      });
    } catch (err) {
      logger.error({ err, postId: post.id }, 'Failed to recover stuck publishing post');
    }
  }
}

async function runPeriodicSessionCleanup(): Promise<void> {
  const now = Date.now();
  if (now - lastSessionCleanupAt < SESSION_CLEANUP_INTERVAL_MS) {
    return;
  }
  lastSessionCleanupAt = now;
  const pruned = await authRepository.pruneExpiredSessions();
  if (pruned > 0) {
    logger.info({ pruned }, 'Pruned expired sessions');
  }
}

/**
 * Executes one deterministic scheduler cycle (session cleanup, stuck recovery, and due post claims).
 */
export async function runSchedulerTick(): Promise<void> {
  const tickPromise = (async () => {
    try {
      await runPeriodicSessionCleanup();
    } catch (err) {
      logger.warn({ err }, 'Periodic session cleanup failed');
    }

    await recoverStuckPublishingPosts();

    const claimToken = Bun.randomUUIDv7();
    const claimedPosts = await postsRepository.atomicClaimDueScheduledPosts(
      CLAIM_BATCH_LIMIT,
      claimToken,
    );

    if (claimedPosts.length === 0) {
      return;
    }

    await Promise.allSettled(
      claimedPosts.map((post) =>
        executeClaimedPostPublish(post.id, claimToken, { allowRetry: true }),
      ),
    );
  })();

  inFlightTick = tickPromise;
  try {
    await tickPromise;
  } finally {
    if (inFlightTick === tickPromise) {
      inFlightTick = null;
    }
  }
}

function scheduleNextTick(): void {
  if (!schedulerRunning) {
    return;
  }
  const pollMs = getEnv().SCHEDULER_POLL_MS;
  pollTimer = setTimeout(() => {
    pollTimer = null;
    void runSchedulerTick()
      .catch((err) => {
        logger.error({ err }, 'Scheduler tick failed');
      })
      .finally(() => {
        scheduleNextTick();
      });
  }, pollMs);
}

/**
 * Starts the non-overlapping background scheduler loop.
 */
export function startScheduler(): void {
  if (schedulerRunning) {
    return;
  }
  schedulerRunning = true;
  logger.info({ pollMs: getEnv().SCHEDULER_POLL_MS }, 'Background scheduler started');
  scheduleNextTick();
}

/**
 * Stops scheduling new ticks and awaits any in-flight tick and background publishes.
 */
export async function stopScheduler(): Promise<void> {
  schedulerRunning = false;
  if (pollTimer !== null) {
    clearTimeout(pollTimer);
    pollTimer = null;
  }
  if (inFlightTick !== null) {
    await inFlightTick.catch(() => undefined);
  }
  await drainBackgroundPublishes();
  logger.info('Background scheduler stopped');
}
