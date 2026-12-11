import { and, asc, count, desc, eq, gte, inArray, isNull, lte, lt, or, sql } from 'drizzle-orm';
import { type PostCountsDto, PostStatus } from '@postpost/shared';
import { type DbExecutor, getDb } from '@/db/index';
import {
  type NewPostRow,
  type PostItemRow,
  postItems,
  type PostRow,
  posts,
  socialAccounts,
} from '@/db/schemas/index';
import type { PostWithRelations } from '@/features/posts/mappers/index';
import type { ListPostsQuery } from '@/features/posts/schemas/index';

export interface PaginatedPostsRepoResult {
  records: PostWithRelations[];
  total: number;
  counts: PostCountsDto;
}

async function loadItemsGroupedByPostId(
  postIds: string[],
  tx?: DbExecutor,
): Promise<Map<string, PostItemRow[]>> {
  const grouped = new Map<string, PostItemRow[]>();
  if (postIds.length === 0) {
    return grouped;
  }

  const db = tx ?? getDb();
  const rows = await db
    .select()
    .from(postItems)
    .where(inArray(postItems.postId, postIds))
    .orderBy(asc(postItems.position));

  for (const row of rows) {
    const existing = grouped.get(row.postId);
    if (existing) {
      existing.push(row);
    } else {
      grouped.set(row.postId, [row]);
    }
  }

  return grouped;
}

export const postsRepository = {
  async listPaginated(
    userId: string,
    query: ListPostsQuery,
    tx?: DbExecutor,
  ): Promise<PaginatedPostsRepoResult> {
    const db = tx ?? getDb();
    const conditions = [eq(posts.userId, userId), isNull(posts.deletedAt)];
    if (query.status) {
      conditions.push(eq(posts.status, query.status));
    }
    if (query.socialAccountId) {
      conditions.push(eq(posts.socialAccountId, query.socialAccountId));
    }
    const whereClause = and(...conditions);

    const totalRows = await db.select({ total: count() }).from(posts).where(whereClause);
    const total = Number(totalRows[0]?.total ?? 0);

    const offset = (query.page - 1) * query.limit;
    const orderExpr =
      query.status === PostStatus.SCHEDULED ? asc(posts.scheduledAt) : desc(posts.createdAt);

    // LEFT JOIN social_accounts without filtering deletedAt so historical posts retain @username
    const joinedRows = await db
      .select({
        post: posts,
        socialAccount: socialAccounts,
      })
      .from(posts)
      .leftJoin(socialAccounts, eq(posts.socialAccountId, socialAccounts.id))
      .where(whereClause)
      .orderBy(orderExpr, desc(posts.id))
      .limit(query.limit)
      .offset(offset);

    const postIds = joinedRows.map((row) => row.post.id);
    const itemsByPostId = await loadItemsGroupedByPostId(postIds, db);

    const records: PostWithRelations[] = joinedRows.map((row) => ({
      post: row.post,
      socialAccount: row.socialAccount,
      items: itemsByPostId.get(row.post.id) ?? [],
    }));

    const statusCountsRows = await db
      .select({
        status: posts.status,
        total: count(),
      })
      .from(posts)
      .where(and(eq(posts.userId, userId), isNull(posts.deletedAt)))
      .groupBy(posts.status);

    const counts: PostCountsDto = {
      scheduled: 0,
      draft: 0,
      published: 0,
      failed: 0,
    };
    for (const row of statusCountsRows) {
      const value = Number(row.total);
      if (row.status === PostStatus.SCHEDULED) counts.scheduled = value;
      else if (row.status === PostStatus.DRAFT) counts.draft = value;
      else if (row.status === PostStatus.PUBLISHED) counts.published = value;
      else if (row.status === PostStatus.FAILED) counts.failed = value;
    }

    return { records, total, counts };
  },

  async findByIdForUser(
    postId: string,
    userId: string,
    tx?: DbExecutor,
  ): Promise<PostWithRelations | null> {
    const db = tx ?? getDb();
    const rows = await db
      .select({
        post: posts,
        socialAccount: socialAccounts,
      })
      .from(posts)
      .leftJoin(socialAccounts, eq(posts.socialAccountId, socialAccounts.id))
      .where(and(eq(posts.id, postId), eq(posts.userId, userId), isNull(posts.deletedAt)))
      .limit(1);

    const match = rows[0];
    if (!match) {
      return null;
    }

    const itemsByPostId = await loadItemsGroupedByPostId([match.post.id], db);
    return {
      post: match.post,
      socialAccount: match.socialAccount,
      items: itemsByPostId.get(match.post.id) ?? [],
    };
  },

  async findByIdInternal(postId: string, tx?: DbExecutor): Promise<PostWithRelations | null> {
    const db = tx ?? getDb();
    const rows = await db
      .select({
        post: posts,
        socialAccount: socialAccounts,
      })
      .from(posts)
      .leftJoin(socialAccounts, eq(posts.socialAccountId, socialAccounts.id))
      .where(and(eq(posts.id, postId), isNull(posts.deletedAt)))
      .limit(1);

    const match = rows[0];
    if (!match) {
      return null;
    }

    const itemsByPostId = await loadItemsGroupedByPostId([match.post.id], db);
    return {
      post: match.post,
      socialAccount: match.socialAccount,
      items: itemsByPostId.get(match.post.id) ?? [],
    };
  },

  async findItemsByPostId(postId: string, tx?: DbExecutor): Promise<PostItemRow[]> {
    const db = tx ?? getDb();
    return db
      .select()
      .from(postItems)
      .where(eq(postItems.postId, postId))
      .orderBy(asc(postItems.position));
  },

  async createPostWithItems(
    postData: NewPostRow,
    itemContents: string[],
    tx: DbExecutor,
  ): Promise<PostRow> {
    const insertedPosts = await tx.insert(posts).values(postData).returning();
    const createdPost = insertedPosts[0];
    if (!createdPost) {
      throw new Error('Failed to insert post row');
    }

    const itemsPayload = itemContents.map((content, position) => ({
      postId: createdPost.id,
      position,
      content,
    }));

    await tx.insert(postItems).values(itemsPayload);
    return createdPost;
  },

  async replaceItemsFromPosition(
    postId: string,
    startPosition: number,
    trailingContents: string[],
    tx: DbExecutor,
  ): Promise<void> {
    await tx
      .delete(postItems)
      .where(and(eq(postItems.postId, postId), gte(postItems.position, startPosition)));

    if (trailingContents.length > 0) {
      const payload = trailingContents.map((content, idx) => ({
        postId,
        position: startPosition + idx,
        content,
      }));
      await tx.insert(postItems).values(payload);
    }
  },

  async updatePostForUser(
    postId: string,
    userId: string,
    data: Partial<NewPostRow>,
    tx?: DbExecutor,
  ): Promise<PostRow | null> {
    const db = tx ?? getDb();
    const rows = await db
      .update(posts)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(posts.id, postId), eq(posts.userId, userId), isNull(posts.deletedAt)))
      .returning();
    return rows[0] ?? null;
  },

  async atomicClaimForPublish(
    postId: string,
    userId: string,
    allowedStatuses: readonly PostStatus[],
    claimToken: string,
    tx?: DbExecutor,
  ): Promise<PostRow | null> {
    const db = tx ?? getDb();
    const now = new Date();
    const rows = await db
      .update(posts)
      .set({
        status: PostStatus.PUBLISHING,
        claimedAt: now,
        claimToken,
        retryCount: 0,
        nextAttemptAt: null,
        lastError: null,
        updatedAt: now,
      })
      .where(
        and(
          eq(posts.id, postId),
          eq(posts.userId, userId),
          isNull(posts.deletedAt),
          inArray(posts.status, [...allowedStatuses]),
        ),
      )
      .returning();
    return rows[0] ?? null;
  },

  async atomicClaimDueScheduledPosts(limit: number, claimToken: string): Promise<PostRow[]> {
    const db = getDb();
    const now = new Date();

    return db.transaction(async (tx) => {
      const candidates = await tx
        .select({ id: posts.id })
        .from(posts)
        .where(
          and(
            isNull(posts.deletedAt),
            eq(posts.status, PostStatus.SCHEDULED),
            lte(posts.scheduledAt, now),
            or(isNull(posts.nextAttemptAt), lte(posts.nextAttemptAt, now)),
          ),
        )
        .orderBy(asc(posts.scheduledAt))
        .limit(limit)
        .for('update', { skipLocked: true });

      if (candidates.length === 0) {
        return [];
      }

      const ids = candidates.map((row) => row.id);
      return tx
        .update(posts)
        .set({
          status: PostStatus.PUBLISHING,
          claimedAt: now,
          claimToken,
          updatedAt: now,
        })
        .where(inArray(posts.id, ids))
        .returning();
    });
  },

  async atomicRecoverStuckPublishingPosts(
    staleMinutes: number,
    recoveryClaimToken: string,
  ): Promise<PostRow[]> {
    const db = getDb();
    const now = new Date();
    const cutoff = new Date(now.getTime() - staleMinutes * 60 * 1000);

    return db.transaction(async (tx) => {
      const candidates = await tx
        .select({ id: posts.id })
        .from(posts)
        .where(
          and(
            isNull(posts.deletedAt),
            eq(posts.status, PostStatus.PUBLISHING),
            lt(posts.claimedAt, cutoff),
            sql`EXISTS (SELECT 1 FROM post_items WHERE post_items.post_id = ${posts.id})`,
          ),
        )
        .limit(10)
        .for('update', { skipLocked: true });

      if (candidates.length === 0) {
        return [];
      }

      const ids = candidates.map((row) => row.id);
      return tx
        .update(posts)
        .set({
          claimedAt: now,
          claimToken: recoveryClaimToken,
          updatedAt: now,
        })
        .where(inArray(posts.id, ids))
        .returning();
    });
  },

  async completeClaimedPost(
    postId: string,
    claimToken: string,
    data: Partial<NewPostRow>,
  ): Promise<PostRow | null> {
    const db = getDb();
    const rows = await db
      .update(posts)
      .set({ ...data, updatedAt: new Date() })
      .where(
        and(
          eq(posts.id, postId),
          eq(posts.claimToken, claimToken),
          eq(posts.status, PostStatus.PUBLISHING),
        ),
      )
      .returning();
    return rows[0] ?? null;
  },

  async heartbeatClaimedPost(postId: string, claimToken: string): Promise<void> {
    const db = getDb();
    const now = new Date();
    await db
      .update(posts)
      .set({ claimedAt: now, updatedAt: now })
      .where(
        and(
          eq(posts.id, postId),
          eq(posts.claimToken, claimToken),
          eq(posts.status, PostStatus.PUBLISHING),
        ),
      );
  },

  async markPostItemPublished(
    itemId: string,
    externalPostId: string,
    publishedAt: Date,
  ): Promise<void> {
    const db = getDb();
    await db
      .update(postItems)
      .set({
        externalPostId,
        publishedAt,
        updatedAt: publishedAt,
      })
      .where(eq(postItems.id, itemId));
  },

  async clearPostItemExternalId(itemId: string, tx?: DbExecutor): Promise<void> {
    const db = tx ?? getDb();
    await db
      .update(postItems)
      .set({
        externalPostId: null,
        updatedAt: new Date(),
      })
      .where(eq(postItems.id, itemId));
  },

  async softDeletePost(postId: string, userId: string, tx?: DbExecutor): Promise<boolean> {
    const db = tx ?? getDb();
    const now = new Date();
    const rows = await db
      .update(posts)
      .set({ deletedAt: now, updatedAt: now })
      .where(and(eq(posts.id, postId), eq(posts.userId, userId), isNull(posts.deletedAt)))
      .returning({ id: posts.id });
    return rows.length > 0;
  },
};
