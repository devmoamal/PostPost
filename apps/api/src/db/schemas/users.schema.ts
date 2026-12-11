import { isNull, sql } from 'drizzle-orm';
import { index, pgTable, text, uniqueIndex } from 'drizzle-orm/pg-core';
import type { UserRole } from '@postpost/shared';
import { primaryKeyUuidV7, softDelete, timestamps } from '@/db/helpers/columns';

export const users = pgTable(
  'users',
  {
    id: primaryKeyUuidV7(),
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    name: text('name').notNull(),
    role: text('role').$type<UserRole>().notNull(),
    ...timestamps,
    ...softDelete,
  },
  (table) => [
    uniqueIndex('users_email_active_uidx')
      .on(table.email)
      .where(isNull(table.deletedAt)),
    uniqueIndex('users_single_owner_uidx')
      .on(sql`(1)`)
      .where(sql`${table.role} = 'owner' AND ${table.deletedAt} IS NULL`),
    index('users_deleted_at_idx').on(table.deletedAt),
  ],
);

export type UserRow = typeof users.$inferSelect;
export type NewUserRow = typeof users.$inferInsert;
