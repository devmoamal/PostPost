import { relations } from 'drizzle-orm';
import { apiKeys } from '@/db/schemas/apiKeys.schema';
import { postItems } from '@/db/schemas/postItems.schema';
import { posts } from '@/db/schemas/posts.schema';
import { sessions } from '@/db/schemas/sessions.schema';
import { socialAccounts } from '@/db/schemas/socialAccounts.schema';
import { users } from '@/db/schemas/users.schema';

export * from '@/db/schemas/users.schema';
export * from '@/db/schemas/sessions.schema';
export * from '@/db/schemas/socialAccounts.schema';
export * from '@/db/schemas/posts.schema';
export * from '@/db/schemas/postItems.schema';
export * from '@/db/schemas/apiKeys.schema';

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  socialAccounts: many(socialAccounts),
  posts: many(posts),
  apiKeys: many(apiKeys),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
}));

export const socialAccountsRelations = relations(socialAccounts, ({ one, many }) => ({
  user: one(users, {
    fields: [socialAccounts.userId],
    references: [users.id],
  }),
  posts: many(posts),
}));

export const postsRelations = relations(posts, ({ one, many }) => ({
  user: one(users, {
    fields: [posts.userId],
    references: [users.id],
  }),
  socialAccount: one(socialAccounts, {
    fields: [posts.socialAccountId],
    references: [socialAccounts.id],
  }),
  items: many(postItems),
}));

export const postItemsRelations = relations(postItems, ({ one }) => ({
  post: one(posts, {
    fields: [postItems.postId],
    references: [posts.id],
  }),
}));

export const apiKeysRelations = relations(apiKeys, ({ one }) => ({
  user: one(users, {
    fields: [apiKeys.userId],
    references: [users.id],
  }),
}));
