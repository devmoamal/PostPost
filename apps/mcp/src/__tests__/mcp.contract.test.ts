import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { createApp } from '@/app';
import { resetEnvCache } from '@/config/env.config';
import { clearApiKeyCache } from '@/middlewares/apiKeyAuth.middleware';

const VALID_API_KEY = 'pp_live_11112222333344445555666677778888';
const INVALID_API_KEY = 'pp_live_deadbeefdeadbeefdeadbeefdeadbeef';
const ACCOUNT_ID = '01900000-0000-7000-8000-000000000101';
const POST_ID = '01900000-0000-7000-8000-000000000201';

const USER_DTO = {
  id: '01900000-0000-7000-8000-000000000001',
  email: 'owner@example.com',
  name: 'Owner',
  role: 'owner',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

interface RecordedApiCall {
  method: string;
  path: string;
  apiKey: string | null;
  body: unknown;
}

function mcpJsonHeaders(apiKey?: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
    ...(apiKey !== undefined ? { 'X-API-Key': apiKey } : {}),
  };
}

describe('MCP contract & X-API-Key verification', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    process.env.NODE_ENV = 'test';
    process.env.API_INTERNAL_URL = 'http://mock-api.local';
    clearApiKeyCache();
    resetEnvCache();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    clearApiKeyCache();
    resetEnvCache();
  });

  test('returns 401 on initialize and tools/list when X-API-Key is missing', async () => {
    let fetchCalled = false;
    globalThis.fetch = Object.assign(
      async () => {
        fetchCalled = true;
        return new Response('Unexpected', { status: 500 });
      },
      { preconnect: originalFetch.preconnect },
    );

    const app = createApp();

    const initRes = await app.request('http://localhost/mcp', {
      method: 'POST',
      headers: mcpJsonHeaders(),
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2025-03-26',
          capabilities: {},
          clientInfo: { name: 'test-client', version: '1.0.0' },
        },
      }),
    });
    expect(initRes.status).toBe(401);

    const listRes = await app.request('http://localhost/mcp', {
      method: 'POST',
      headers: mcpJsonHeaders(),
      body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }),
    });
    expect(listRes.status).toBe(401);
    expect(fetchCalled).toBe(false);
  });

  test('returns 401 on initialize and tools/list when X-API-Key is invalid', async () => {
    let authCalls = 0;
    globalThis.fetch = Object.assign(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        if (url.endsWith('/api/v1/auth/me')) {
          authCalls += 1;
          const headers = new Headers(init?.headers);
          expect(headers.get('X-API-Key')).toBe(INVALID_API_KEY);
          return new Response(
            JSON.stringify({
              ok: false,
              error: { code: 'UNAUTHORIZED', message: 'Invalid API key' },
            }),
            { status: 401, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response('Not Found', { status: 404 });
      },
      { preconnect: originalFetch.preconnect },
    );

    const app = createApp();

    const initRes = await app.request('http://localhost/mcp', {
      method: 'POST',
      headers: mcpJsonHeaders(INVALID_API_KEY),
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2025-03-26',
          capabilities: {},
          clientInfo: { name: 'test-client', version: '1.0.0' },
        },
      }),
    });
    expect(initRes.status).toBe(401);

    const listRes = await app.request('http://localhost/mcp', {
      method: 'POST',
      headers: mcpJsonHeaders(INVALID_API_KEY),
      body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }),
    });
    expect(listRes.status).toBe(401);
    expect(authCalls).toBe(2);
  });

  test('evicts 30s auth cache immediately when downstream API returns 401', async () => {
    let authMeCount = 0;
    let keyRevoked = false;

    globalThis.fetch = Object.assign(
      async (input: string | URL | Request) => {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;

        if (url.endsWith('/api/v1/auth/me')) {
          authMeCount += 1;
          if (keyRevoked) {
            return new Response(
              JSON.stringify({
                ok: false,
                error: { code: 'UNAUTHORIZED', message: 'Invalid API key' },
              }),
              { status: 401, headers: { 'Content-Type': 'application/json' } },
            );
          }
          return new Response(JSON.stringify({ ok: true, data: { user: USER_DTO } }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        if (url.endsWith('/api/v1/social-accounts')) {
          if (keyRevoked) {
            return new Response(
              JSON.stringify({
                ok: false,
                error: { code: 'UNAUTHORIZED', message: 'Invalid API key' },
              }),
              { status: 401, headers: { 'Content-Type': 'application/json' } },
            );
          }
          return new Response(JSON.stringify({ ok: true, data: { items: [] } }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        return new Response('Not Found', { status: 404 });
      },
      { preconnect: originalFetch.preconnect },
    );

    const app = createApp();

    // 1. First request populates 30s cache
    const res1 = await app.request('http://localhost/mcp', {
      method: 'POST',
      headers: mcpJsonHeaders(VALID_API_KEY),
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'list_connected_accounts', arguments: {} },
      }),
    });
    expect(res1.status).toBe(200);
    expect(authMeCount).toBe(1);

    // 2. Revoke key downstream; second request hits auth cache, calls downstream, gets 401 -> evicts cache
    keyRevoked = true;
    const res2 = await app.request('http://localhost/mcp', {
      method: 'POST',
      headers: mcpJsonHeaders(VALID_API_KEY),
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: { name: 'list_connected_accounts', arguments: {} },
      }),
    });
    expect(res2.status).toBe(200);
    const body2 = (await res2.json()) as {
      result: { isError?: boolean; content: Array<{ text: string }> };
    };
    expect(body2.result.isError).toBe(true);
    expect(body2.result.content[0]?.text).toBe('UNAUTHORIZED: Invalid API key');
    expect(authMeCount).toBe(1);

    // 3. Third request must re-hit /api/v1/auth/me (cache was evicted) and fail with 401
    const res3 = await app.request('http://localhost/mcp', {
      method: 'POST',
      headers: mcpJsonHeaders(VALID_API_KEY),
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/list',
        params: {},
      }),
    });
    expect(res3.status).toBe(401);
    expect(authMeCount).toBe(2);
  });

  test('all 6 tools forward X-API-Key, invoke expected API endpoints, and map { ok: false, error } to isError: true', async () => {
    const recordedCalls: RecordedApiCall[] = [];
    let simulateApiError = false;

    globalThis.fetch = Object.assign(
      async (input: string | URL | Request, init?: RequestInit) => {
        const rawUrl =
          typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        const parsed = new URL(rawUrl);
        const pathWithQuery = `${parsed.pathname}${parsed.search}`;
        const headers = new Headers(init?.headers);
        const apiKey = headers.get('X-API-Key');
        const method = init?.method ?? 'GET';
        const body = init?.body ? JSON.parse(String(init.body)) : undefined;

        if (parsed.pathname === '/api/v1/auth/me') {
          return new Response(JSON.stringify({ ok: true, data: { user: USER_DTO } }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        recordedCalls.push({ method, path: pathWithQuery, apiKey, body });

        if (simulateApiError) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: {
                code: 'FORBIDDEN',
                message: 'Missing required API key scope',
              },
            }),
            { status: 403, headers: { 'Content-Type': 'application/json' } },
          );
        }

        return new Response(JSON.stringify({ ok: true, data: { handled: pathWithQuery } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      },
      { preconnect: originalFetch.preconnect },
    );

    const app = createApp();
    const toolCases: Array<{
      name: string;
      args: Record<string, unknown>;
      expectedMethod: string;
      expectedPath: string;
      expectedBody?: unknown;
    }> = [
      {
        name: 'list_connected_accounts',
        args: {},
        expectedMethod: 'GET',
        expectedPath: '/api/v1/social-accounts',
      },
      {
        name: 'publish_post',
        args: { socialAccountId: ACCOUNT_ID, items: ['Hello X'] },
        expectedMethod: 'POST',
        expectedPath: '/api/v1/posts',
        expectedBody: { socialAccountId: ACCOUNT_ID, items: ['Hello X'], publishNow: true },
      },
      {
        name: 'schedule_post',
        args: {
          socialAccountId: ACCOUNT_ID,
          items: ['Scheduled item 1', 'Scheduled item 2'],
          scheduledAt: '2027-01-01T12:00:00Z',
        },
        expectedMethod: 'POST',
        expectedPath: '/api/v1/posts',
        expectedBody: {
          socialAccountId: ACCOUNT_ID,
          items: ['Scheduled item 1', 'Scheduled item 2'],
          scheduledAt: '2027-01-01T12:00:00Z',
        },
      },
      {
        name: 'list_posts',
        args: { status: 'scheduled', socialAccountId: ACCOUNT_ID, page: 2, limit: 10 },
        expectedMethod: 'GET',
        expectedPath: `/api/v1/posts?status=scheduled&socialAccountId=${ACCOUNT_ID}&page=2&limit=10`,
      },
      {
        name: 'cancel_scheduled_post',
        args: { postId: POST_ID },
        expectedMethod: 'POST',
        expectedPath: `/api/v1/posts/${POST_ID}/cancel`,
      },
      {
        name: 'delete_published_post',
        args: { postId: POST_ID },
        expectedMethod: 'DELETE',
        expectedPath: `/api/v1/posts/${POST_ID}?deleteRemote=true`,
      },
    ];

    // Success pass for all 6 tools
    for (let idx = 0; idx < toolCases.length; idx += 1) {
      const tc = toolCases[idx]!;
      const res = await app.request('http://localhost/mcp', {
        method: 'POST',
        headers: mcpJsonHeaders(VALID_API_KEY),
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: idx + 1,
          method: 'tools/call',
          params: { name: tc.name, arguments: tc.args },
        }),
      });
      expect(res.status).toBe(200);
      const json = (await res.json()) as {
        result: { isError?: boolean; content: Array<{ text: string }> };
      };
      expect(json.result.isError).toBeUndefined();
      expect(json.result.content[0]?.text).toContain(tc.expectedPath);

      const call = recordedCalls[idx]!;
      expect(call.apiKey).toBe(VALID_API_KEY);
      expect(call.method).toBe(tc.expectedMethod);
      expect(call.path).toBe(tc.expectedPath);
      if (tc.expectedBody !== undefined) {
        expect(call.body).toEqual(tc.expectedBody);
      }
    }

    // Error mapping pass for all 6 tools
    simulateApiError = true;
    for (let idx = 0; idx < toolCases.length; idx += 1) {
      const tc = toolCases[idx]!;
      const res = await app.request('http://localhost/mcp', {
        method: 'POST',
        headers: mcpJsonHeaders(VALID_API_KEY),
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 100 + idx,
          method: 'tools/call',
          params: { name: tc.name, arguments: tc.args },
        }),
      });
      expect(res.status).toBe(200);
      const json = (await res.json()) as {
        result: { isError?: boolean; content: Array<{ text: string }> };
      };
      expect(json.result.isError).toBe(true);
      expect(json.result.content[0]?.text).toBe('FORBIDDEN: Missing required API key scope');
    }
  });
});
