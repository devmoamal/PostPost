import { afterEach, describe, expect, test } from 'bun:test';
import { createApp } from '@/app';
import { parseEnv, resetEnvCache } from '@/config/env.config';
import { clearApiKeyCache } from '@/middlewares/apiKeyAuth.middleware';

describe('MCP server auth and Streamable HTTP contract', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    clearApiKeyCache();
    resetEnvCache();
  });

  test('parseEnv validates API_INTERNAL_URL', () => {
    expect(() => parseEnv({ NODE_ENV: 'test' })).toThrow();
    const env = parseEnv({
      NODE_ENV: 'test',
      MCP_PORT: '3001',
      API_INTERNAL_URL: 'http://127.0.0.1:3000/',
    });
    expect(env.API_INTERNAL_URL).toBe('http://127.0.0.1:3000');
  });

  test('rejects /mcp requests without X-API-Key with 401 before transport', async () => {
    process.env.NODE_ENV = 'test';
    process.env.API_INTERNAL_URL = 'http://127.0.0.1:3000';
    resetEnvCache();

    const app = createApp();
    const res = await app.request('http://localhost/mcp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
    });

    expect(res.status).toBe(401);
  });

  test('caches valid X-API-Key for 30s, lists 6 tools, and maps API error to isError', async () => {
    process.env.NODE_ENV = 'test';
    process.env.API_INTERNAL_URL = 'http://mock-api.local';
    resetEnvCache();

    let authMeCount = 0;
    globalThis.fetch = Object.assign(
      async (input: string | URL | Request) => {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        if (url.endsWith('/api/v1/auth/me')) {
          authMeCount += 1;
          return new Response(
            JSON.stringify({
              ok: true,
              data: {
                user: {
                  id: '01900000-0000-7000-8000-000000000001',
                  email: 'owner@example.com',
                  name: 'Owner',
                  role: 'owner',
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                },
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }

        if (url.endsWith('/api/v1/social-accounts')) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: {
                code: 'FORBIDDEN',
                message: 'Insufficient API key scope',
              },
            }),
            { status: 403, headers: { 'Content-Type': 'application/json' } },
          );
        }

        return new Response('Not Found', { status: 404 });
      },
      { preconnect: originalFetch.preconnect },
    );

    const app = createApp();
    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'X-API-Key': 'pp_live_0123456789abcdef0123456789abcdef',
    };

    const listRes = await app.request('http://localhost/mcp', {
      method: 'POST',
      headers,
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
    });
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as {
      result: { tools: Array<{ name: string }> };
    };
    const toolNames = listJson.result.tools.map((tool) => tool.name).sort();
    expect(toolNames).toEqual([
      'cancel_scheduled_post',
      'delete_published_post',
      'list_connected_accounts',
      'list_posts',
      'publish_post',
      'schedule_post',
    ]);

    const callRes = await app.request('http://localhost/mcp', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: { name: 'list_connected_accounts', arguments: {} },
      }),
    });
    expect(callRes.status).toBe(200);
    const callJson = (await callRes.json()) as {
      result: { isError?: boolean; content: Array<{ text: string }> };
    };
    expect(callJson.result.isError).toBe(true);
    expect(callJson.result.content[0]?.text).toBe('FORBIDDEN: Insufficient API key scope');

    // Second request hit the 30s in-memory SHA-256 auth cache
    expect(authMeCount).toBe(1);
  });
});
