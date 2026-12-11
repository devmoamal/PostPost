import { isNull } from 'drizzle-orm';
import { index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import type { AccountStatus, SocialPlatform } from '@postpost/shared';
import { primaryKeyUuidV7, softDelete, timestamps } from '@/db/helpers/columns';
import { users } from '@/db/schemas/users.schema';

export const socialAccounts = pgTable(
  'social_accounts',
  {
    id: primaryKeyUuidV7(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    provider: text('provider').$type<SocialPlatform>().notNull(),
    providerAccountId: text('provider_account_id').notNull(),
    username: text('username').notNull(),
    displayName: text('display_name').notNull(),
    avatarUrl: text('avatar_url'),
    accessTokenEncrypted: text('access_token_encrypted').notNull(),
    refreshTokenEncrypted: text('refresh_token_encrypted'),
    tokenExpiresAt: timestamp('token_expires_at', { withTimezone: true }),
    scopes: text('scopes').array().notNull(),
    status: text('status').$type<AccountStatus>().notNull(),
    ...timestamps,
    ...softDelete,
  },
  (table) => [
    uniqueIndex('social_accounts_owner_provider_uidx')
      .on(table.userId, table.provider, table.providerAccountId)
      .where(isNull(table.deletedAt)),
    index('social_accounts_user_id_idx').on(table.userId),
    index('social_accounts_deleted_at_idx').on(table.deletedAt),
    index('social_accounts_status_idx').on(table.status),
  ],
);

export type SocialAccountRow = typeof socialAccounts.$inferSelect;
export type NewSocialAccountRow = typeof socialAccounts.$inferInsert;
