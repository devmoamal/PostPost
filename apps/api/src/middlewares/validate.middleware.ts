import { validator } from 'hono/validator';
import type { z } from 'zod';
import { ErrorCode } from '@postpost/shared';
import { AppError } from '@/lib/errors';

function parseWithSchema<T extends z.ZodTypeAny>(schema: T, raw: unknown): z.output<T> {
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new AppError(ErrorCode.VALIDATION_ERROR, 'Validation failed', {
      issues: result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }
  return result.data;
}

export function validateBody<T extends z.ZodTypeAny>(schema: T) {
  return validator('json', (value: unknown) => parseWithSchema(schema, value));
}

export function validateParams<T extends z.ZodTypeAny>(schema: T) {
  return validator('param', (value: unknown) => parseWithSchema(schema, value));
}

export function validateQuery<T extends z.ZodTypeAny>(schema: T) {
  return validator('query', (value: unknown) => parseWithSchema(schema, value));
}
