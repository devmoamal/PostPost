import { isNull } from 'drizzle-orm';
import { index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import type { PostStatus } from '@postpost/shared';
import { primaryKeyUuidV7, softDelete, timestamps } from '@/db/helpers/columns';
import { socialAccounts } from '@/db/schemas/socialAccounts.schema';
import { users } from '@/db/schemas/users.schema';

export const posts = pgTable(
  'posts',
  {
    id: primaryKeyUuidV7(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    // Nullable only when status = 'draft'; enforced non-null in service before scheduling or publishing
    socialAccountId: uuid('social_account_id').references(() => socialAccounts.id, {
      onDelete: 'set null',
    }),
    status: text('status').$type<PostStatus>().notNull(),
    scheduledAt: timestamp('scheduled_at', { withTimezone: true }),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    claimedAt: timestamp('claimed_at', { withTimezone: true }),
    claimToken: uuid('claim_token'),
    retryCount: integer('retry_count').notNull().default(0),
    nextAttemptAt: timestamp('next_attempt_at', { withTimezone: true }),
    lastError: text('last_error'),
    ...timestamps,
    ...softDelete,
  },
  (table) => [
    index('posts_scheduler_poll_idx')
      .on(table.status, table.scheduledAt, table.nextAttemptAt)
      .where(isNull(table.deletedAt)),
    index('posts_user_status_created_idx').on(table.userId, table.status, table.createdAt),
    index('posts_social_account_id_idx').on(table.socialAccountId),
    index('posts_deleted_at_idx').on(table.deletedAt),
  ],
);

export type PostRow = typeof posts.$inferSelect;
export type NewPostRow = typeof posts.$inferInsert;
