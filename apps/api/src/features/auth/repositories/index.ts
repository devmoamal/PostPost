import { and, eq, isNull, lt, ne } from 'drizzle-orm';
import { UserRole } from '@postpost/shared';
import { type DbExecutor, getDb } from '@/db/index';
import {
  type NewSessionRow,
  type NewUserRow,
  sessions,
  type SessionRow,
  type UserRow,
  users,
} from '@/db/schemas/index';

export const authRepository = {
  async findUserByEmail(email: string, tx?: DbExecutor): Promise<UserRow | null> {
    const db = tx ?? getDb();
    const rows = await db
      .select()
      .from(users)
      .where(and(eq(users.email, email), isNull(users.deletedAt)))
      .limit(1);
    return rows[0] ?? null;
  },

  async findUserById(id: string, tx?: DbExecutor): Promise<UserRow | null> {
    const db = tx ?? getDb();
    const rows = await db
      .select()
      .from(users)
      .where(and(eq(users.id, id), isNull(users.deletedAt)))
      .limit(1);
    return rows[0] ?? null;
  },

  async hasActiveOwner(tx?: DbExecutor): Promise<boolean> {
    const db = tx ?? getDb();
    const rows = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.role, UserRole.OWNER), isNull(users.deletedAt)))
      .limit(1);
    return rows.length > 0;
  },

  async createUser(data: NewUserRow, tx?: DbExecutor): Promise<UserRow> {
    const db = tx ?? getDb();
    const rows = await db.insert(users).values(data).returning();
    const created = rows[0];
    if (!created) {
      throw new Error('Failed to insert user row');
    }
    return created;
  },

  async updatePasswordHash(userId: string, passwordHash: string, tx?: DbExecutor): Promise<void> {
    const db = tx ?? getDb();
    await db
      .update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(and(eq(users.id, userId), isNull(users.deletedAt)));
  },

  async createSession(data: NewSessionRow, tx?: DbExecutor): Promise<SessionRow> {
    const db = tx ?? getDb();
    const rows = await db.insert(sessions).values(data).returning();
    const created = rows[0];
    if (!created) {
      throw new Error('Failed to insert session row');
    }
    return created;
  },

  async deleteSessionByTokenHash(tokenHash: string, tx?: DbExecutor): Promise<void> {
    const db = tx ?? getDb();
    await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
  },

  async deleteOtherUserSessions(
    userId: string,
    currentTokenHash: string,
    tx?: DbExecutor,
  ): Promise<void> {
    const db = tx ?? getDb();
    await db
      .delete(sessions)
      .where(and(eq(sessions.userId, userId), ne(sessions.tokenHash, currentTokenHash)));
  },

  async pruneExpiredSessions(tx?: DbExecutor): Promise<number> {
    const db = tx ?? getDb();
    const deleted = await db
      .delete(sessions)
      .where(lt(sessions.expiresAt, new Date()))
      .returning({ id: sessions.id });
    return deleted.length;
  },
};
