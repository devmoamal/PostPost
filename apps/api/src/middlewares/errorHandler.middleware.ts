import type { ErrorHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { ZodError } from 'zod';
import { ErrorCode } from '@postpost/shared';
import { AppError } from '@/lib/errors';
import { logger } from '@/lib/logger';
import { sendError } from '@/lib/response';
import type { AppEnv } from '@/types/context';

export const errorHandler: ErrorHandler<AppEnv> = (err, c) => {
  const requestId = c.get('requestId');

  if (err instanceof AppError) {
    if (err.status >= 500) {
      logger.error({ requestId, err, code: err.code }, err.message);
    } else {
      logger.warn({ requestId, code: err.code }, err.message);
    }
    return sendError(c, err.code, err.message, err.details);
  }

  if (err instanceof ZodError) {
    return sendError(c, ErrorCode.VALIDATION_ERROR, 'Validation failed', {
      issues: err.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }

  if (err instanceof HTTPException) {
    if (err.status === 400) {
      return sendError(c, ErrorCode.VALIDATION_ERROR, err.message || 'Invalid request');
    }
    if (err.status === 401) {
      return sendError(c, ErrorCode.UNAUTHORIZED, err.message || 'Unauthorized');
    }
    if (err.status === 403) {
      return sendError(c, ErrorCode.FORBIDDEN, err.message || 'Forbidden');
    }
    if (err.status === 404) {
      return sendError(c, ErrorCode.NOT_FOUND, err.message || 'Not found');
    }
  }

  if (err instanceof SyntaxError) {
    return sendError(c, ErrorCode.VALIDATION_ERROR, 'Malformed JSON request body');
  }

  logger.error({ requestId, err }, 'Unhandled internal error');
  return sendError(c, ErrorCode.INTERNAL_ERROR, 'Internal server error');
};
