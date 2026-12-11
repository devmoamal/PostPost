import { sql } from 'drizzle-orm';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { getEnv } from '@/config/env.config';
import * as schema from '@/db/schemas/index';
import { logger } from '@/lib/logger';

export type DbClient = PostgresJsDatabase<typeof schema>;
export type DbTransaction = Parameters<Parameters<DbClient['transaction']>[0]>[0];
export type DbExecutor = DbClient | DbTransaction;

let sqlClient: postgres.Sql | null = null;
let dbInstance: DbClient | null = null;

function ensureDb(): DbClient {
  if (!sqlClient || !dbInstance) {
    const env = getEnv();
    sqlClient = postgres(env.DATABASE_URL, {
      max: env.PG_POOL_MAX,
      idle_timeout: 20,
      connect_timeout: 10,
      onnotice: () => {
        // Suppress PostgreSQL NOTICE noise in structured logs
      },
    });
    dbInstance = drizzle(sqlClient, { schema });
  }
  return dbInstance;
}

/**
 * Returns the lazily initialized Drizzle database client.
 */
export function getDb(): DbClient {
  return ensureDb();
}

/**
 * Verifies database connectivity on application startup.
 */
export async function connectDb(): Promise<DbClient> {
  const client = ensureDb();
  await client.execute(sql`SELECT 1`);
  logger.info('PostgreSQL connection verified');
  return client;
}

/**
 * Checks PostgreSQL readiness for `/health/ready`.
 */
export async function checkDbHealth(): Promise<boolean> {
  try {
    const client = ensureDb();
    await client.execute(sql`SELECT 1`);
    return true;
  } catch (err) {
    logger.warn({ err }, 'Database readiness check failed');
    return false;
  }
}

/**
 * Gracefully drains and closes the PostgreSQL connection pool.
 */
export async function closeDb(): Promise<void> {
  if (sqlClient) {
    const client = sqlClient;
    sqlClient = null;
    dbInstance = null;
    await client.end({ timeout: 5 });
    logger.info('PostgreSQL pool closed');
  }
}
