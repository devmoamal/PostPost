import { index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { primaryKeyUuidV7, timestamps } from '@/db/helpers/columns';
import { posts } from '@/db/schemas/posts.schema';

export const postItems = pgTable(
  'post_items',
  {
    id: primaryKeyUuidV7(),
    postId: uuid('post_id')
      .notNull()
      .references(() => posts.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    content: text('content').notNull(),
    externalPostId: text('external_post_id'),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    // TODO(x-paid-tier): Add media_ids attachment relation when paid/v2 media upload is enabled
    ...timestamps,
  },
  (table) => [
    uniqueIndex('post_items_post_position_uidx').on(table.postId, table.position),
    index('post_items_post_id_idx').on(table.postId),
  ],
);

export type PostItemRow = typeof postItems.$inferSelect;
export type NewPostItemRow = typeof postItems.$inferInsert;
