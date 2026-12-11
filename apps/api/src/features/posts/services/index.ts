import {
  AccountStatus,
  ErrorCode,
  type PaginatedPostsDto,
  type PostDto,
  PostStatus,
} from '@postpost/shared';
import { getDb } from '@/db/index';
import { socialAccountsRepository } from '@/features/social-accounts/repositories/index';
import { PostMapper } from '@/features/posts/mappers/index';
import { postsRepository } from '@/features/posts/repositories/index';
import type {
  CreatePostInput,
  ListPostsQuery,
  UpdatePostInput,
} from '@/features/posts/schemas/index';
import {
  dispatchBackgroundPublish,
  executeClaimedPostPublish,
} from '@/features/posts/services/publisher';
import { AppError } from '@/lib/errors';
import { getProvider } from '@/providers/registry';
import { ProviderCallError } from '@/providers/types';
import { tokenManager } from '@/providers/x/tokenManager';

const MIN_SCHEDULE_LEAD_MS = 30_000;

function assertValidScheduledAt(isoString: string): Date {
  const scheduled = new Date(isoString);
  if (Number.isNaN(scheduled.getTime())) {
    throw new AppError(ErrorCode.VALIDATION_ERROR, 'Invalid scheduledAt timestamp');
  }
  if (scheduled.getTime() <= Date.now() + MIN_SCHEDULE_LEAD_MS) {
    throw new AppError(
      ErrorCode.VALIDATION_ERROR,
      'scheduledAt must be at least 30 seconds in the future',
    );
  }
  return scheduled;
}

async function assertActiveOwnedAccount(userId: string, socialAccountId: string) {
  const account = await socialAccountsRepository.findByIdForUser(socialAccountId, userId);
  if (!account) {
    throw new AppError(ErrorCode.NOT_FOUND, 'Social account not found');
  }
  if (account.status !== AccountStatus.ACTIVE) {
    throw new AppError(
      ErrorCode.SOCIAL_ACCOUNT_REAUTH_REQUIRED,
      'Social account requires reconnection before publishing or scheduling',
    );
  }
  return account;
}

export interface PublishExecutionHttpResult {
  statusCode: 200 | 202;
  post: PostDto;
}

export const postsService = {
  async listPosts(userId: string, query: ListPostsQuery): Promise<PaginatedPostsDto> {
    const result = await postsRepository.listPaginated(userId, query);
    const totalPages = Math.max(1, Math.ceil(result.total / query.limit));
    return {
      items: PostMapper.toDtoList(result.records),
      meta: {
        page: query.page,
        limit: query.limit,
        total: result.total,
        totalPages,
      },
      counts: result.counts,
    };
  },

  async getPost(userId: string, postId: string): Promise<PostDto> {
    const record = await postsRepository.findByIdForUser(postId, userId);
    if (!record) {
      throw new AppError(ErrorCode.NOT_FOUND, 'Post not found');
    }
    return PostMapper.toDto(record);
  },

  async createPost(
    userId: string,
    input: CreatePostInput,
  ): Promise<{ statusCode: 200 | 201 | 202; post: PostDto }> {
    const socialAccountId = input.socialAccountId ?? null;

    if (input.publishNow) {
      if (!socialAccountId) {
        throw new AppError(
          ErrorCode.VALIDATION_ERROR,
          'socialAccountId is required to publish immediately',
        );
      }
      await assertActiveOwnedAccount(userId, socialAccountId);

      const claimToken = Bun.randomUUIDv7();
      const now = new Date();
      const db = getDb();
      const created = await db.transaction((tx) =>
        postsRepository.createPostWithItems(
          {
            userId,
            socialAccountId,
            status: PostStatus.PUBLISHING,
            claimedAt: now,
            claimToken,
            retryCount: 0,
          },
          input.items,
          tx,
        ),
      );

      if (input.items.length === 1) {
        const outcome = await executeClaimedPostPublish(created.id, claimToken, {
          allowRetry: false,
        });
        const updated = await postsService.getPost(userId, created.id);
        if (outcome.outcome !== 'published') {
          throw new AppError(
            outcome.errorCode ?? ErrorCode.PROVIDER_ERROR,
            outcome.message ?? 'Failed to publish post',
            { post: updated },
          );
        }
        return { statusCode: 200, post: updated };
      }

      dispatchBackgroundPublish(created.id, claimToken);
      const publishingPost = await postsService.getPost(userId, created.id);
      return { statusCode: 202, post: publishingPost };
    }

    if (input.scheduledAt !== undefined) {
      if (!socialAccountId) {
        throw new AppError(
          ErrorCode.VALIDATION_ERROR,
          'socialAccountId is required to schedule a post',
        );
      }
      await assertActiveOwnedAccount(userId, socialAccountId);
      const scheduledAt = assertValidScheduledAt(input.scheduledAt);

      const db = getDb();
      const created = await db.transaction((tx) =>
        postsRepository.createPostWithItems(
          {
            userId,
            socialAccountId,
            status: PostStatus.SCHEDULED,
            scheduledAt,
            retryCount: 0,
          },
          input.items,
          tx,
        ),
      );
      const post = await postsService.getPost(userId, created.id);
      return { statusCode: 201, post };
    }

    if (socialAccountId !== null) {
      const account = await socialAccountsRepository.findByIdForUser(socialAccountId, userId);
      if (!account) {
        throw new AppError(ErrorCode.NOT_FOUND, 'Social account not found');
      }
    }

    const db = getDb();
    const created = await db.transaction((tx) =>
      postsRepository.createPostWithItems(
        {
          userId,
          socialAccountId,
          status: PostStatus.DRAFT,
          retryCount: 0,
        },
        input.items,
        tx,
      ),
    );
    const post = await postsService.getPost(userId, created.id);
    return { statusCode: 201, post };
  },

  async updatePost(userId: string, postId: string, input: UpdatePostInput): Promise<PostDto> {
    const existing = await postsRepository.findByIdForUser(postId, userId);
    if (!existing) {
      throw new AppError(ErrorCode.NOT_FOUND, 'Post not found');
    }

    const currentStatus = existing.post.status;
    if (currentStatus === PostStatus.PUBLISHING || currentStatus === PostStatus.PUBLISHED) {
      throw new AppError(
        ErrorCode.INVALID_STATE_TRANSITION,
        `Cannot edit a post in "${currentStatus}" state`,
      );
    }

    const nextStatus = input.status ?? currentStatus;
    const nextSocialAccountId =
      input.socialAccountId !== undefined
        ? input.socialAccountId
        : existing.post.socialAccountId;

    let nextScheduledAt = existing.post.scheduledAt;
    if (nextStatus === PostStatus.DRAFT) {
      nextScheduledAt = null;
    } else if (input.scheduledAt !== undefined) {
      nextScheduledAt = input.scheduledAt ? assertValidScheduledAt(input.scheduledAt) : null;
    }

    if (nextStatus === PostStatus.SCHEDULED) {
      if (!nextSocialAccountId) {
        throw new AppError(
          ErrorCode.VALIDATION_ERROR,
          'socialAccountId is required when scheduling a post',
        );
      }
      if (!nextScheduledAt || nextScheduledAt.getTime() <= Date.now() + MIN_SCHEDULE_LEAD_MS) {
        throw new AppError(
          ErrorCode.VALIDATION_ERROR,
          'scheduledAt must be at least 30 seconds in the future',
        );
      }
      await assertActiveOwnedAccount(userId, nextSocialAccountId);
    } else if (input.socialAccountId !== undefined && nextSocialAccountId !== null) {
      const account = await socialAccountsRepository.findByIdForUser(nextSocialAccountId, userId);
      if (!account) {
        throw new AppError(ErrorCode.NOT_FOUND, 'Social account not found');
      }
    }

    // Enforce immutability of socialAccountId and already-published items in failed partial threads
    const publishedPrefixCount = existing.items.filter(
      (item) => item.externalPostId !== null,
    ).length;

    if (
      publishedPrefixCount > 0 &&
      input.socialAccountId !== undefined &&
      input.socialAccountId !== existing.post.socialAccountId
    ) {
      throw new AppError(
        ErrorCode.INVALID_STATE_TRANSITION,
        'Cannot change socialAccountId on a partially published thread',
      );
    }

    if (input.items !== undefined && publishedPrefixCount > 0) {
      if (input.items.length < publishedPrefixCount) {
        throw new AppError(
          ErrorCode.INVALID_STATE_TRANSITION,
          'Cannot remove already-published items from a partially published thread',
        );
      }
      for (let idx = 0; idx < existing.items.length; idx += 1) {
        const item = existing.items[idx];
        if (item && item.externalPostId !== null && input.items[idx] !== item.content) {
          throw new AppError(
            ErrorCode.INVALID_STATE_TRANSITION,
            'Cannot modify already-published items in a partially published thread',
          );
        }
      }
    }

    const db = getDb();
    await db.transaction(async (tx) => {
      const resetRetryFields =
        currentStatus === PostStatus.FAILED && nextStatus === PostStatus.SCHEDULED;

      await postsRepository.updatePostForUser(
        postId,
        userId,
        {
          socialAccountId: nextSocialAccountId,
          status: nextStatus,
          scheduledAt: nextScheduledAt,
          ...(nextStatus === PostStatus.DRAFT ? { nextAttemptAt: null } : {}),
          ...(resetRetryFields
            ? { retryCount: 0, nextAttemptAt: null, lastError: null }
            : {}),
        },
        tx,
      );

      if (input.items !== undefined) {
        const trailingItems = input.items.slice(publishedPrefixCount);
        await postsRepository.replaceItemsFromPosition(
          postId,
          publishedPrefixCount,
          trailingItems,
          tx,
        );
      }
    });

    return postsService.getPost(userId, postId);
  },

  async publishPostNow(userId: string, postId: string): Promise<PublishExecutionHttpResult> {
    const existing = await postsRepository.findByIdForUser(postId, userId);
    if (!existing) {
      throw new AppError(ErrorCode.NOT_FOUND, 'Post not found');
    }

    if (
      existing.post.status !== PostStatus.DRAFT &&
      existing.post.status !== PostStatus.SCHEDULED &&
      existing.post.status !== PostStatus.FAILED
    ) {
      throw new AppError(
        ErrorCode.INVALID_STATE_TRANSITION,
        `Cannot publish a post in "${existing.post.status}" state`,
      );
    }

    if (!existing.post.socialAccountId) {
      throw new AppError(
        ErrorCode.VALIDATION_ERROR,
        'socialAccountId is required before publishing',
      );
    }
    await assertActiveOwnedAccount(userId, existing.post.socialAccountId);

    const claimToken = Bun.randomUUIDv7();
    const claimed = await postsRepository.atomicClaimForPublish(
      postId,
      userId,
      [PostStatus.DRAFT, PostStatus.SCHEDULED, PostStatus.FAILED],
      claimToken,
    );

    if (!claimed) {
      throw new AppError(
        ErrorCode.INVALID_STATE_TRANSITION,
        'Post could not be claimed for publishing',
      );
    }

    const unpublishedCount = existing.items.filter((item) => item.externalPostId === null).length;
    if (unpublishedCount <= 1) {
      const outcome = await executeClaimedPostPublish(postId, claimToken, {
        allowRetry: false,
      });
      const updated = await postsService.getPost(userId, postId);
      if (outcome.outcome !== 'published') {
        throw new AppError(
          outcome.errorCode ?? ErrorCode.PROVIDER_ERROR,
          outcome.message ?? 'Failed to publish post',
          { post: updated },
        );
      }
      return { statusCode: 200, post: updated };
    }

    dispatchBackgroundPublish(postId, claimToken);
    const publishingPost = await postsService.getPost(userId, postId);
    return { statusCode: 202, post: publishingPost };
  },

  async cancelScheduledPost(userId: string, postId: string): Promise<PostDto> {
    const existing = await postsRepository.findByIdForUser(postId, userId);
    if (!existing) {
      throw new AppError(ErrorCode.NOT_FOUND, 'Post not found');
    }

    if (existing.post.status !== PostStatus.SCHEDULED) {
      throw new AppError(
        ErrorCode.INVALID_STATE_TRANSITION,
        `Only scheduled posts can be canceled (current status: "${existing.post.status}")`,
      );
    }

    await postsRepository.updatePostForUser(postId, userId, {
      status: PostStatus.DRAFT,
      scheduledAt: null,
      nextAttemptAt: null,
    });

    return postsService.getPost(userId, postId);
  },

  async deletePost(userId: string, postId: string, deleteRemote: boolean): Promise<void> {
    const existing = await postsRepository.findByIdForUser(postId, userId);
    if (!existing) {
      throw new AppError(ErrorCode.NOT_FOUND, 'Post not found');
    }

    if (existing.post.status === PostStatus.PUBLISHING) {
      throw new AppError(
        ErrorCode.INVALID_STATE_TRANSITION,
        'Cannot delete a post while it is actively publishing',
      );
    }

    if (
      deleteRemote &&
      (existing.post.status === PostStatus.PUBLISHED ||
        existing.post.status === PostStatus.FAILED)
    ) {
      const publishedItems = existing.items.filter((item) => item.externalPostId !== null);
      if (publishedItems.length > 0) {
        const account = existing.socialAccount;
        if (!account || account.deletedAt !== null) {
          throw new AppError(
            ErrorCode.SOCIAL_ACCOUNT_REAUTH_REQUIRED,
            'Cannot delete remote tweets because the social account is disconnected',
          );
        }

        const provider = getProvider(account.provider);
        for (const item of publishedItems) {
          const externalPostId = item.externalPostId;
          if (!externalPostId) continue;

          try {
            // Both 'deleted' and 'not_found' (404) are treated as successfully removed remotely
            await tokenManager.withAccountTokenRetry(account.id, (accessToken) =>
              provider.deletePost({ accessToken, externalPostId }),
            );
            await postsRepository.clearPostItemExternalId(item.id);
          } catch (err) {
            if (err instanceof AppError) {
              throw err;
            }
            if (err instanceof ProviderCallError) {
              throw new AppError(
                err.status === 401
                  ? ErrorCode.SOCIAL_ACCOUNT_REAUTH_REQUIRED
                  : ErrorCode.PROVIDER_ERROR,
                err.message,
              );
            }
            throw new AppError(ErrorCode.PROVIDER_ERROR, 'Failed to delete remote post');
          }
        }
      }
    }

    await postsRepository.softDeletePost(postId, userId);
  },
};
