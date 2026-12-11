import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { ERROR_HTTP_STATUS, type ApiError, type ApiSuccess, type ErrorCode } from '@postpost/shared';
import type { AppEnv } from '@/types/context';

export function sendSuccess<T>(
  c: Context<AppEnv>,
  data: T,
  status: ContentfulStatusCode = 200,
): Response {
  const body: ApiSuccess<T> = { ok: true, data };
  return c.json(body, status);
}

export function sendError(
  c: Context<AppEnv>,
  code: ErrorCode,
  message: string,
  details?: Record<string, unknown>,
): Response {
  const status = ERROR_HTTP_STATUS[code] as ContentfulStatusCode;
  const body: ApiError = {
    ok: false,
    error: details !== undefined ? { code, message, details } : { code, message },
  };
  return c.json(body, status);
}
