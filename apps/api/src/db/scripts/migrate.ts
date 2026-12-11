import { resolve } from 'node:path';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { getEnv } from '@/config/env.config';
import { logger } from '@/lib/logger';

const MIGRATION_ADVISORY_LOCK_ID = 728391045;

async function runMigrations(): Promise<void> {
  const env = getEnv();
  const migrationsFolder = resolve(import.meta.dir, '../../../drizzle');
  const sql = postgres(env.DATABASE_URL, { max: 1 });

  try {
    logger.info({ migrationsFolder }, 'Acquiring migration advisory lock');
    await sql`SELECT pg_advisory_lock(${MIGRATION_ADVISORY_LOCK_ID})`;

    const db = drizzle(sql);
    await migrate(db, { migrationsFolder });
    logger.info('Database migrations completed successfully');
  } finally {
    try {
      await sql`SELECT pg_advisory_unlock(${MIGRATION_ADVISORY_LOCK_ID})`;
    } catch (unlockErr) {
      logger.warn({ err: unlockErr }, 'Failed to release migration advisory lock');
    }
    await sql.end({ timeout: 5 });
  }
}

runMigrations()
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    logger.fatal({ err }, 'Database migration failed');
    process.exit(1);
  });
