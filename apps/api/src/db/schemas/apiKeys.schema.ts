import { index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import type { ApiKeyScope } from '@postpost/shared';
import { primaryKeyUuidV7, softDelete, timestamps } from '@/db/helpers/columns';
import { users } from '@/db/schemas/users.schema';

export const apiKeys = pgTable(
  'api_keys',
  {
    id: primaryKeyUuidV7(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    keyPrefix: text('key_prefix').notNull(),
    keyHash: text('key_hash').notNull(),
    scopes: text('scopes').array().$type<ApiKeyScope[]>().notNull(),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    ...timestamps,
    ...softDelete,
  },
  (table) => [
    uniqueIndex('api_keys_key_hash_uidx').on(table.keyHash),
    index('api_keys_user_id_idx').on(table.userId),
    index('api_keys_deleted_at_idx').on(table.deletedAt),
  ],
);

export type ApiKeyRow = typeof apiKeys.$inferSelect;
export type NewApiKeyRow = typeof apiKeys.$inferInsert;
