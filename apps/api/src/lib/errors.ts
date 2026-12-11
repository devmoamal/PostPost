import { ERROR_HTTP_STATUS, type ErrorCode } from '@postpost/shared';

/**
 * Domain error mapped automatically to HTTP status codes via ERROR_HTTP_STATUS.
 */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details?: Record<string, unknown>;

  constructor(code: ErrorCode, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.status = ERROR_HTTP_STATUS[code];
    if (details !== undefined) {
      this.details = details;
    }
  }
}
