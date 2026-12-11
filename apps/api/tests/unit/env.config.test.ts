import { describe, expect, test } from 'bun:test';
import { parseEnv } from '@/config/env.config';

const VALID_KEY_32 = Buffer.alloc(32, 7).toString('base64');
const OLD_KEY_32 = Buffer.alloc(32, 3).toString('base64');

function baseEnv(overrides: Record<string, string | undefined> = {}): Record<string, string | undefined> {
  return {
    NODE_ENV: 'test',
    APP_MODE: 'self-hosted',
    ALLOW_REGISTRATION: 'false',
    API_PORT: '3000',
    DATABASE_URL: 'postgres://postgres:postgres@localhost:5432/postpostapp',
    PG_POOL_MAX: '15',
    ENCRYPTION_KEY: `k1:${VALID_KEY_32}`,
    SESSION_TTL_DAYS: '30',
    API_PUBLIC_URL: 'https://api.example.com/',
    WEB_ORIGIN: 'https://app.example.com/',
    X_CLIENT_ID: 'client-id',
    X_CLIENT_SECRET: 'client-secret',
    ...overrides,
  };
}

describe('API env.config parseEnv', () => {
  test('normalizes URLs and derives default X_REDIRECT_URI', () => {
    const env = parseEnv(baseEnv());
    expect(env.API_PUBLIC_URL).toBe('https://api.example.com');
    expect(env.WEB_ORIGIN).toBe('https://app.example.com');
    expect(env.X_REDIRECT_URI).toBe('https://api.example.com/api/v1/social-accounts/x/callback');
    expect(env.X_API_BASE_URL).toBe('https://api.x.com');
    expect(env.SCHEDULER_POLL_MS).toBe(15000);
  });

  test('rejects ENCRYPTION_KEY that is not 32 bytes', () => {
    const shortKey = Buffer.alloc(16, 1).toString('base64');
    expect(() => parseEnv(baseEnv({ ENCRYPTION_KEY: `k1:${shortKey}` }))).toThrow();
  });

  test('rejects duplicate key IDs in ENCRYPTION_PREVIOUS_KEYS', () => {
    expect(() =>
      parseEnv(
        baseEnv({
          ENCRYPTION_PREVIOUS_KEYS: `k1:${OLD_KEY_32}`,
        }),
      ),
    ).toThrow();
  });

  test('enforces SCHEDULER_POLL_MS minimum per NODE_ENV', () => {
    expect(parseEnv(baseEnv({ NODE_ENV: 'test', SCHEDULER_POLL_MS: '50' })).SCHEDULER_POLL_MS).toBe(50);
    expect(() => parseEnv(baseEnv({ NODE_ENV: 'test', SCHEDULER_POLL_MS: '49' }))).toThrow();
    expect(() => parseEnv(baseEnv({ NODE_ENV: 'production', SCHEDULER_POLL_MS: '1000' }))).toThrow();
  });

  test('validates TRUSTED_PROXY_CIDRS', () => {
    const env = parseEnv(baseEnv({ TRUSTED_PROXY_CIDRS: '127.0.0.1/32, 10.0.0.0/8' }));
    expect(env.TRUSTED_PROXY_CIDRS).toEqual(['127.0.0.1/32', '10.0.0.0/8']);
    expect(() => parseEnv(baseEnv({ TRUSTED_PROXY_CIDRS: 'not-a-cidr/99' }))).toThrow();
  });
});
