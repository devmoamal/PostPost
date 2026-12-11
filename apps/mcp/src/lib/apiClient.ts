import { type ApiResponse, ErrorCode } from '@postpost/shared';
import { getEnv } from '@/config/env.config';
import { logger } from '@/lib/logger';

const API_REQUEST_TIMEOUT_MS = 20_000;

export interface ApiCallResult<T> {
  status: number;
  payload: ApiResponse<T>;
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    apiKey: string;
    body?: unknown;
  },
): Promise<ApiCallResult<T>> {
  const url = `${getEnv().API_INTERNAL_URL}${path}`;
  const headers: Record<string, string> = {
    'X-API-Key': options.apiKey,
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  try {
    const res = await fetch(url, {
      method: options.method ?? 'GET',
      headers,
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
      signal: AbortSignal.timeout(API_REQUEST_TIMEOUT_MS),
    });

    let parsed: unknown = null;
    try {
      parsed = await res.json();
    } catch {
      parsed = null;
    }

    if (
      parsed &&
      typeof parsed === 'object' &&
      'ok' in parsed &&
      typeof (parsed as { ok: unknown }).ok === 'boolean'
    ) {
      return {
        status: res.status,
        payload: parsed as ApiResponse<T>,
      };
    }

    return {
      status: res.status,
      payload: {
        ok: false,
        error: {
          code: res.status === 401 ? ErrorCode.UNAUTHORIZED : ErrorCode.INTERNAL_ERROR,
          message: `Unexpected API response (${res.status})`,
        },
      },
    };
  } catch (err) {
    logger.warn({ err, path }, 'Failed to reach internal API');
    return {
      status: 502,
      payload: {
        ok: false,
        error: {
          code: ErrorCode.PROVIDER_ERROR,
          message: err instanceof Error ? err.message : 'Failed to reach API service',
        },
      },
    };
  }
}
