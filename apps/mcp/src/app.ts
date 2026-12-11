import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { Hono } from 'hono';
import { logger } from '@/lib/logger';
import {
  apiKeyAuthMiddleware,
  type McpAppEnv,
} from '@/middlewares/apiKeyAuth.middleware';
import { createMcpServer } from '@/tools/index';

export function createApp(): Hono<McpAppEnv> {
  const app = new Hono<McpAppEnv>();

  app.get('/health', (c) => c.json({ ok: true }));

  app.use('/mcp', apiKeyAuthMiddleware);

  app.all('/mcp', async (c) => {
    const apiKey = c.get('apiKey');
    const server = createMcpServer(apiKey);
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });

    try {
      await server.connect(transport);
      return await transport.handleRequest(c.req.raw);
    } catch (err) {
      logger.error({ err }, 'MCP request handling error');
      return c.json(
        {
          jsonrpc: '2.0',
          error: {
            code: -32603,
            message: 'Internal MCP server error',
          },
          id: null,
        },
        500,
      );
    } finally {
      await server.close().catch(() => undefined);
    }
  });

  return app;
}
