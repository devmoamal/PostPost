import { afterEach, describe, expect, test } from 'bun:test';
import { resetEnvCache } from '@/config/env.config';
import { ProviderCallError } from '@/providers/types';
import { XProvider } from '@/providers/x/x.provider';

const VALID_KEY_32 = Buffer.alloc(32, 5).toString('base64');

function setupTestEnv(mockBaseUrl: string): void {
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL = 'postgres://postgres:postgres@localhost:5432/postpostapp';
  process.env.ENCRYPTION_KEY = `k1:${VALID_KEY_32}`;
  process.env.API_PUBLIC_URL = 'http://localhost:3000';
  process.env.WEB_ORIGIN = 'http://localhost:5173';
  process.env.X_CLIENT_ID = 'test-client';
  process.env.X_CLIENT_SECRET = 'test-secret';
  process.env.X_API_BASE_URL = mockBaseUrl;
  resetEnvCache();
}

describe('XProvider', () => {
  const originalFetch = globalThis.fetch;

  function setMockFetch(
    handler: (input: string | URL | Request, init?: RequestInit) => Promise<Response>,
  ): void {
    globalThis.fetch = Object.assign(handler, { preconnect: originalFetch.preconnect });
  }

  afterEach(() => {
    globalThis.fetch = originalFetch;
    resetEnvCache();
  });

  test('buildAuthUrl generates PKCE S256 authorize URL with offline.access', () => {
    setupTestEnv('https://api.x.com');
    const provider = new XProvider();
    const url = new URL(
      provider.buildAuthUrl({
        state: 'state-123',
        codeChallenge: 'challenge-xyz',
        redirectUri: 'http://localhost:3000/api/v1/social-accounts/x/callback',
      }),
    );

    expect(url.origin).toBe('https://x.com');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('scope')).toContain('offline.access');
  });

  test('publishThread skips already-published items and chains reply IDs', async () => {
    setupTestEnv('https://mock-x.local');
    const calls: Array<{ body: unknown }> = [];

    setMockFetch(async (_input: string | URL | Request, init?: RequestInit) => {
      const body = init?.body ? JSON.parse(String(init.body)) : null;
      calls.push({ body });
      return new Response(JSON.stringify({ data: { id: 'tweet-2' } }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const provider = new XProvider();
    const publishedCallbacks: Array<{ itemId: string; externalPostId: string }> = [];

    const result = await provider.publishThread({
      accessToken: 'access-token',
      items: [
        { id: 'item-1', content: 'First', externalPostId: 'tweet-1' },
        { id: 'item-2', content: 'Second', externalPostId: null },
      ],
      onItemPublished: async (itemId, externalPostId) => {
        publishedCallbacks.push({ itemId, externalPostId });
      },
    });

    expect(calls).toHaveLength(1);
    expect(calls[0]?.body).toEqual({
      text: 'Second',
      reply: { in_reply_to_tweet_id: 'tweet-1' },
    });
    expect(publishedCallbacks).toEqual([{ itemId: 'item-2', externalPostId: 'tweet-2' }]);
    expect(result.publishedItems).toHaveLength(1);
  });

  test('publishThread parses 24h rate limit headers on 429', async () => {
    setupTestEnv('https://mock-x.local');
    const resetEpoch = Math.floor((Date.now() + 7200_000) / 1000);

    setMockFetch(async () =>
      new Response(JSON.stringify({ detail: 'Too Many Requests' }), {
        status: 429,
        headers: {
          'Content-Type': 'application/json',
          'x-user-limit-24hour-remaining': '0',
          'x-user-limit-24hour-reset': String(resetEpoch),
        },
      }));

    const provider = new XProvider();
    try {
      await provider.publishThread({
        accessToken: 'access-token',
        items: [{ id: 'item-1', content: 'Hello', externalPostId: null }],
        onItemPublished: async () => undefined,
      });
      throw new Error('Expected ProviderCallError');
    } catch (err) {
      expect(err).toBeInstanceOf(ProviderCallError);
      const pErr = err as ProviderCallError;
      expect(pErr.status).toBe(429);
      expect(pErr.rateLimit?.user24hRemaining).toBe(0);
      expect(pErr.rateLimit?.user24hResetAt?.getTime()).toBe(resetEpoch * 1000);
    }
  });

  test('deletePost maps 404 to not_found and 200 to deleted', async () => {
    setupTestEnv('https://mock-x.local');
    let nextStatus = 404;

    setMockFetch(async () =>
      new Response(JSON.stringify({ data: { deleted: nextStatus === 200 } }), {
        status: nextStatus,
        headers: { 'Content-Type': 'application/json' },
      }));

    const provider = new XProvider();
    expect(await provider.deletePost({ accessToken: 'tok', externalPostId: '111' })).toBe('not_found');

    nextStatus = 200;
    expect(await provider.deletePost({ accessToken: 'tok', externalPostId: '222' })).toBe('deleted');
  });
});
