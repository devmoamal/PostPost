import { createApp } from '@/app';
import { getEnv } from '@/config/env.config';
import { logger } from '@/lib/logger';

function main(): void {
  const env = getEnv();
  const app = createApp();
  const server = Bun.serve({
    port: env.MCP_PORT,
    fetch: app.fetch,
  });

  logger.info({ port: server.port }, 'PostPostApp MCP server listening');

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    logger.info({ signal }, 'Shutting down MCP server gracefully');
    try {
      await server.stop(true);
      process.exit(0);
    } catch (err) {
      logger.error({ err }, 'Error during MCP shutdown');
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

main();
