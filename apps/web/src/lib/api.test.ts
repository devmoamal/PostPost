import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError, api } from './api';

describe('api client', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('unwraps { ok: true, data } responses with credentials included', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ ok: true, data: { hello: 'world' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const data = await api.get<{ hello: string }>('/api/v1/auth/me');
    expect(data).toEqual({ hello: 'world' });
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/v1/auth/me',
      expect.objectContaining({
        method: 'GET',
        credentials: 'include',
      }),
    );
  });

  it('throws ApiClientError for { ok: false, error } envelopes', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: false,
          error: { code: 'UNAUTHORIZED', message: 'Session expired' },
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    await expect(api.get('/api/v1/auth/me')).rejects.toMatchObject({
      name: 'ApiClientError',
      code: 'UNAUTHORIZED',
      message: 'Session expired',
      status: 401,
    } satisfies Partial<ApiClientError>);
  });
});
