import { isIP } from 'node:net';
import { z } from 'zod';
import { APP_MODES } from '@postpost/shared';

const KEY_ID_REGEX = /^[A-Za-z0-9_-]{1,32}$/;
const BASE64_REGEX = /^[A-Za-z0-9+/]+={0,2}$/;

export interface ParsedKeyEntry {
  kid: string;
  key: Buffer;
}

/**
 * Parses and validates a `<kid>:<base64>` 32-byte encryption key entry.
 */
export function parseEncryptionKeyEntry(raw: string): ParsedKeyEntry {
  const colonIdx = raw.indexOf(':');
  if (colonIdx <= 0) {
    throw new Error('Encryption key must be in "<kid>:<base64>" format');
  }

  const kid = raw.slice(0, colonIdx).trim();
  const b64 = raw.slice(colonIdx + 1).trim();

  if (!KEY_ID_REGEX.test(kid)) {
    throw new Error(`Invalid encryption key ID "${kid}"`);
  }

  if (!b64 || !BASE64_REGEX.test(b64)) {
    throw new Error(`Invalid base64 payload for encryption key "${kid}"`);
  }

  const key = Buffer.from(b64, 'base64');
  if (key.length !== 32) {
    throw new Error(`Encryption key "${kid}" must decode to exactly 32 bytes (got ${key.length})`);
  }

  return { kid, key };
}

function isValidCidr(entry: string): boolean {
  const slashIdx = entry.indexOf('/');
  if (slashIdx === -1) {
    return isIP(entry) !== 0;
  }

  const ip = entry.slice(0, slashIdx);
  const prefixStr = entry.slice(slashIdx + 1);
  if (!/^\d+$/.test(prefixStr)) {
    return false;
  }

  const version = isIP(ip);
  const prefix = Number(prefixStr);
  if (version === 4) {
    return prefix >= 0 && prefix <= 32;
  }
  if (version === 6) {
    return prefix >= 0 && prefix <= 128;
  }
  return false;
}

function emptyToUndefined(value: string | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed;
}

const booleanStringSchema = z
  .enum(['true', 'false'])
  .default('false')
  .transform((value) => value === 'true');

const rawEnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    APP_MODE: z.enum(APP_MODES).default('self-hosted'),
    ALLOW_REGISTRATION: booleanStringSchema,
    INITIAL_SETUP_TOKEN: z.preprocess(
      (value) => (typeof value === 'string' ? emptyToUndefined(value) : value),
      z.string().min(1).optional(),
    ),
    API_PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    DATABASE_URL: z
      .string()
      .trim()
      .min(1, 'DATABASE_URL is required')
      .refine(
        (value) => value.startsWith('postgres://') || value.startsWith('postgresql://'),
        'DATABASE_URL must start with postgres:// or postgresql://',
      ),
    PG_POOL_MAX: z.coerce.number().int().min(1).max(200).default(15),
    ENCRYPTION_KEY: z.string().trim().min(1, 'ENCRYPTION_KEY is required'),
    ENCRYPTION_PREVIOUS_KEYS: z.preprocess(
      (value) => (typeof value === 'string' ? emptyToUndefined(value) : value),
      z.string().optional(),
    ),
    SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
    API_PUBLIC_URL: z.string().trim().url('API_PUBLIC_URL must be a valid URL'),
    WEB_ORIGIN: z
      .string()
      .trim()
      .url('WEB_ORIGIN must be a valid URL')
      .transform((value) => new URL(value).origin),
    TRUSTED_PROXY_CIDRS: z.preprocess(
      (value) => (typeof value === 'string' ? emptyToUndefined(value) : value),
      z.string().optional(),
    ),
    X_CLIENT_ID: z.string().trim().min(1, 'X_CLIENT_ID is required'),
    X_CLIENT_SECRET: z.string().trim().min(1, 'X_CLIENT_SECRET is required'),
    X_REDIRECT_URI: z.preprocess(
      (value) => (typeof value === 'string' ? emptyToUndefined(value) : value),
      z.string().url('X_REDIRECT_URI must be a valid URL').optional(),
    ),
    X_API_BASE_URL: z.preprocess(
      (value) => (typeof value === 'string' ? emptyToUndefined(value) : value),
      z.string().url('X_API_BASE_URL must be a valid URL').default('https://api.x.com'),
    ),
    MCP_PUBLIC_URL: z.preprocess(
      (value) => (typeof value === 'string' ? emptyToUndefined(value) : value),
      z.string().url('MCP_PUBLIC_URL must be a valid URL').default('http://localhost:3001/mcp'),
    ),
    SCHEDULER_POLL_MS: z.coerce.number().int().default(15000),
  })
  .superRefine((data, ctx) => {
    const minPollMs = data.NODE_ENV === 'test' ? 50 : 5000;
    if (data.SCHEDULER_POLL_MS < minPollMs) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['SCHEDULER_POLL_MS'],
        message: `SCHEDULER_POLL_MS must be at least ${minPollMs} in ${data.NODE_ENV} mode`,
      });
    }

    const seenKids = new Set<string>();
    try {
      const primary = parseEncryptionKeyEntry(data.ENCRYPTION_KEY);
      seenKids.add(primary.kid);
    } catch (err) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ENCRYPTION_KEY'],
        message: err instanceof Error ? err.message : 'Invalid ENCRYPTION_KEY',
      });
    }

    if (data.ENCRYPTION_PREVIOUS_KEYS) {
      const entries = data.ENCRYPTION_PREVIOUS_KEYS.split(',')
        .map((item) => item.trim())
        .filter((item) => item.length > 0);

      for (const entry of entries) {
        try {
          const parsed = parseEncryptionKeyEntry(entry);
          if (seenKids.has(parsed.kid)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['ENCRYPTION_PREVIOUS_KEYS'],
              message: `Duplicate encryption key ID "${parsed.kid}"`,
            });
          }
          seenKids.add(parsed.kid);
        } catch (err) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['ENCRYPTION_PREVIOUS_KEYS'],
            message: err instanceof Error ? err.message : 'Invalid ENCRYPTION_PREVIOUS_KEYS entry',
          });
        }
      }
    }

    if (data.TRUSTED_PROXY_CIDRS) {
      const cidrs = data.TRUSTED_PROXY_CIDRS.split(',')
        .map((item) => item.trim())
        .filter((item) => item.length > 0);
      for (const cidr of cidrs) {
        if (!isValidCidr(cidr)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['TRUSTED_PROXY_CIDRS'],
            message: `Invalid CIDR or IP "${cidr}"`,
          });
        }
      }
    }
  });

export interface ApiEnv {
  NODE_ENV: 'development' | 'test' | 'production';
  APP_MODE: 'saas' | 'self-hosted';
  ALLOW_REGISTRATION: boolean;
  INITIAL_SETUP_TOKEN: string | undefined;
  API_PORT: number;
  DATABASE_URL: string;
  PG_POOL_MAX: number;
  ENCRYPTION_KEY: string;
  ENCRYPTION_PREVIOUS_KEYS: string[];
  SESSION_TTL_DAYS: number;
  API_PUBLIC_URL: string;
  WEB_ORIGIN: string;
  TRUSTED_PROXY_CIDRS: string[];
  X_CLIENT_ID: string;
  X_CLIENT_SECRET: string;
  X_REDIRECT_URI: string;
  X_API_BASE_URL: string;
  MCP_PUBLIC_URL: string;
  SCHEDULER_POLL_MS: number;
}

/**
 * Validates raw environment variables with fail-fast Zod checks and normalizes derived defaults.
 */
export function parseEnv(rawEnv: Record<string, string | undefined>): ApiEnv {
  const parsed = rawEnvSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid API environment configuration: ${formatted}`);
  }

  const data = parsed.data;
  const normalizedApiPublicUrl = data.API_PUBLIC_URL.replace(/\/+$/, '');
  const normalizedXApiBaseUrl = data.X_API_BASE_URL.replace(/\/+$/, '');

  const previousKeys = data.ENCRYPTION_PREVIOUS_KEYS
    ? data.ENCRYPTION_PREVIOUS_KEYS.split(',')
        .map((item) => item.trim())
        .filter((item) => item.length > 0)
    : [];

  const trustedProxyCidrs = data.TRUSTED_PROXY_CIDRS
    ? data.TRUSTED_PROXY_CIDRS.split(',')
        .map((item) => item.trim())
        .filter((item) => item.length > 0)
    : [];

  return {
    NODE_ENV: data.NODE_ENV,
    APP_MODE: data.APP_MODE,
    ALLOW_REGISTRATION: data.ALLOW_REGISTRATION,
    INITIAL_SETUP_TOKEN: data.INITIAL_SETUP_TOKEN,
    API_PORT: data.API_PORT,
    DATABASE_URL: data.DATABASE_URL,
    PG_POOL_MAX: data.PG_POOL_MAX,
    ENCRYPTION_KEY: data.ENCRYPTION_KEY,
    ENCRYPTION_PREVIOUS_KEYS: previousKeys,
    SESSION_TTL_DAYS: data.SESSION_TTL_DAYS,
    API_PUBLIC_URL: normalizedApiPublicUrl,
    WEB_ORIGIN: data.WEB_ORIGIN,
    TRUSTED_PROXY_CIDRS: trustedProxyCidrs,
    X_CLIENT_ID: data.X_CLIENT_ID,
    X_CLIENT_SECRET: data.X_CLIENT_SECRET,
    X_REDIRECT_URI:
      data.X_REDIRECT_URI ?? `${normalizedApiPublicUrl}/api/v1/social-accounts/x/callback`,
    X_API_BASE_URL: normalizedXApiBaseUrl,
    MCP_PUBLIC_URL: data.MCP_PUBLIC_URL,
    SCHEDULER_POLL_MS: data.SCHEDULER_POLL_MS,
  };
}

let cachedEnv: ApiEnv | null = null;

/**
 * Returns the validated environment config, parsing `process.env` once on first access.
 */
export function getEnv(): ApiEnv {
  if (!cachedEnv) {
    cachedEnv = parseEnv(process.env);
  }
  return cachedEnv;
}

/**
 * Clears the cached environment object (intended for isolated unit/integration tests).
 */
export function resetEnvCache(): void {
  cachedEnv = null;
}
