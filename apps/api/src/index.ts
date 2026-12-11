import { createApp } from '@/app/index';
import { getEnv } from '@/config/env.config';
import { closeDb, connectDb } from '@/db/index';
import { logger } from '@/lib/logger';
import { tokenManager } from '@/providers/x/tokenManager';
import { startScheduler, stopScheduler } from '@/workers/scheduler.worker';

async function main(): Promise<void> {
  const env = getEnv();
  await connectDb();

  const app = createApp();
  const server = Bun.serve({
    port: env.API_PORT,
    fetch: app.fetch,
  });

  startScheduler();
  logger.info({ port: server.port, mode: env.APP_MODE }, 'PostPostApp API listening');

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    logger.info({ signal }, 'Shutting down API server gracefully');

    try {
      await stopScheduler();
      await tokenManager.drainInFlightRefreshes();
      await server.stop(true);
      await closeDb();
      process.exit(0);
    } catch (err) {
      logger.error({ err }, 'Error during graceful shutdown');
      process.exit(1);
    }
  };

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
}

main().catch((err) => {
  logger.fatal({ err }, 'Failed to start PostPostApp API');
  process.exit(1);
});
