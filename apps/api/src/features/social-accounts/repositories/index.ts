import { and, asc, eq, isNull } from 'drizzle-orm';
import { type AccountStatus, PostStatus, type SocialPlatform } from '@postpost/shared';
import { type DbExecutor, getDb } from '@/db/index';
import {
  type NewSocialAccountRow,
  posts,
  type SocialAccountRow,
  socialAccounts,
} from '@/db/schemas/index';

export const socialAccountsRepository = {
  async listByUserId(userId: string, tx?: DbExecutor): Promise<SocialAccountRow[]> {
    const db = tx ?? getDb();
    return db
      .select()
      .from(socialAccounts)
      .where(and(eq(socialAccounts.userId, userId), isNull(socialAccounts.deletedAt)))
      .orderBy(asc(socialAccounts.createdAt));
  },

  async findByIdForUser(
    id: string,
    userId: string,
    tx?: DbExecutor,
  ): Promise<SocialAccountRow | null> {
    const db = tx ?? getDb();
    const rows = await db
      .select()
      .from(socialAccounts)
      .where(
        and(
          eq(socialAccounts.id, id),
          eq(socialAccounts.userId, userId),
          isNull(socialAccounts.deletedAt),
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  },

  async findByIdActive(id: string, tx?: DbExecutor): Promise<SocialAccountRow | null> {
    const db = tx ?? getDb();
    const rows = await db
      .select()
      .from(socialAccounts)
      .where(and(eq(socialAccounts.id, id), isNull(socialAccounts.deletedAt)))
      .limit(1);
    return rows[0] ?? null;
  },

  async findByOwnerProviderAccountForUpdate(
    userId: string,
    provider: SocialPlatform,
    providerAccountId: string,
    tx: DbExecutor,
  ): Promise<SocialAccountRow | null> {
    const rows = await tx
      .select()
      .from(socialAccounts)
      .where(
        and(
          eq(socialAccounts.userId, userId),
          eq(socialAccounts.provider, provider),
          eq(socialAccounts.providerAccountId, providerAccountId),
          isNull(socialAccounts.deletedAt),
        ),
      )
      .for('update')
      .limit(1);
    return rows[0] ?? null;
  },

  async insertAccount(data: NewSocialAccountRow, tx?: DbExecutor): Promise<SocialAccountRow> {
    const db = tx ?? getDb();
    const rows = await db.insert(socialAccounts).values(data).returning();
    const created = rows[0];
    if (!created) {
      throw new Error('Failed to insert social account row');
    }
    return created;
  },

  async updateAccountById(
    id: string,
    data: Partial<NewSocialAccountRow>,
    tx?: DbExecutor,
  ): Promise<SocialAccountRow | null> {
    const db = tx ?? getDb();
    const rows = await db
      .update(socialAccounts)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(socialAccounts.id, id), isNull(socialAccounts.deletedAt)))
      .returning();
    return rows[0] ?? null;
  },

  async updateAccountStatus(
    id: string,
    status: AccountStatus,
    tx?: DbExecutor,
  ): Promise<void> {
    const db = tx ?? getDb();
    await db
      .update(socialAccounts)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(socialAccounts.id, id), isNull(socialAccounts.deletedAt)));
  },

  async hasPublishingPostsForAccount(
    socialAccountId: string,
    userId: string,
    tx?: DbExecutor,
  ): Promise<boolean> {
    const db = tx ?? getDb();
    const rows = await db
      .select({ id: posts.id })
      .from(posts)
      .where(
        and(
          eq(posts.userId, userId),
          eq(posts.socialAccountId, socialAccountId),
          eq(posts.status, PostStatus.PUBLISHING),
          isNull(posts.deletedAt),
        ),
      )
      .limit(1);
    return rows.length > 0;
  },

  async moveScheduledPostsToDraftForAccount(
    socialAccountId: string,
    userId: string,
    tx?: DbExecutor,
  ): Promise<void> {
    const db = tx ?? getDb();
    await db
      .update(posts)
      .set({
        status: PostStatus.DRAFT,
        socialAccountId: null,
        scheduledAt: null,
        nextAttemptAt: null,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(posts.userId, userId),
          eq(posts.socialAccountId, socialAccountId),
          eq(posts.status, PostStatus.SCHEDULED),
          isNull(posts.deletedAt),
        ),
      );
  },

  async softDeleteAccount(id: string, userId: string, tx?: DbExecutor): Promise<boolean> {
    const db = tx ?? getDb();
    const now = new Date();
    const rows = await db
      .update(socialAccounts)
      .set({ deletedAt: now, updatedAt: now })
      .where(
        and(
          eq(socialAccounts.id, id),
          eq(socialAccounts.userId, userId),
          isNull(socialAccounts.deletedAt),
        ),
      )
      .returning({ id: socialAccounts.id });
    return rows.length > 0;
  },
};
