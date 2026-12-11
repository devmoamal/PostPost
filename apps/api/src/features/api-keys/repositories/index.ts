import { and, desc, eq, isNull } from 'drizzle-orm';
import { type DbExecutor, getDb } from '@/db/index';
import { type ApiKeyRow, apiKeys, type NewApiKeyRow } from '@/db/schemas/index';

export const apiKeysRepository = {
  async listByUserId(userId: string, tx?: DbExecutor): Promise<ApiKeyRow[]> {
    const db = tx ?? getDb();
    return db
      .select()
      .from(apiKeys)
      .where(and(eq(apiKeys.userId, userId), isNull(apiKeys.deletedAt)))
      .orderBy(desc(apiKeys.createdAt));
  },

  async createKey(data: NewApiKeyRow, tx?: DbExecutor): Promise<ApiKeyRow> {
    const db = tx ?? getDb();
    const rows = await db.insert(apiKeys).values(data).returning();
    const created = rows[0];
    if (!created) {
      throw new Error('Failed to insert API key row');
    }
    return created;
  },

  async softDeleteByIdForUser(id: string, userId: string, tx?: DbExecutor): Promise<boolean> {
    const db = tx ?? getDb();
    const now = new Date();
    const rows = await db
      .update(apiKeys)
      .set({ deletedAt: now, updatedAt: now })
      .where(and(eq(apiKeys.id, id), eq(apiKeys.userId, userId), isNull(apiKeys.deletedAt)))
      .returning({ id: apiKeys.id });
    return rows.length > 0;
  },
};
