import { isIP } from 'node:net';
import type { Context, MiddlewareHandler } from 'hono';
import { getConnInfo } from 'hono/bun';
import { ErrorCode } from '@postpost/shared';
import { getEnv } from '@/config/env.config';
import { AppError } from '@/lib/errors';
import type { AppEnv } from '@/types/context';

function normalizeIp(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.toLowerCase().startsWith('::ffff:')) {
    const mapped = trimmed.slice(7);
    if (isIP(mapped) === 4) {
      return mapped;
    }
  }
  return trimmed;
}

function ipv4ToInt(ip: string): bigint {
  const parts = ip.split('.');
  let result = 0n;
  for (const part of parts) {
    result = (result << 8n) + BigInt(Number(part));
  }
  return result;
}

function ipv6ToInt(ip: string): bigint {
  let normalized = ip;
  if (normalized.includes('.')) {
    const lastColon = normalized.lastIndexOf(':');
    const v4Part = normalized.slice(lastColon + 1);
    const v4Int = ipv4ToInt(v4Part);
    const high = ((v4Int >> 16n) & 0xffffn).toString(16);
    const low = (v4Int & 0xffffn).toString(16);
    normalized = `${normalized.slice(0, lastColon)}:${high}:${low}`;
  }

  const halves = normalized.split('::');
  const left = halves[0] ? halves[0].split(':').filter((p) => p.length > 0) : [];
  const right = halves[1] ? halves[1].split(':').filter((p) => p.length > 0) : [];
  const missing = 8 - left.length - right.length;
  const groups = [
    ...left,
    ...Array.from({ length: Math.max(0, missing) }, () => '0'),
    ...right,
  ];

  let result = 0n;
  for (const group of groups) {
    result = (result << 16n) + BigInt(parseInt(group, 16));
  }
  return result;
}

function isIpInCidr(ipRaw: string, cidrRaw: string): boolean {
  const ip = normalizeIp(ipRaw);
  const slashIdx = cidrRaw.indexOf('/');
  const cidrIp = normalizeIp(slashIdx === -1 ? cidrRaw : cidrRaw.slice(0, slashIdx));
  const ipVer = isIP(ip);
  const cidrVer = isIP(cidrIp);

  if (ipVer === 0 || ipVer !== cidrVer) {
    return false;
  }

  const totalBits = ipVer === 4 ? 32 : 128;
  const prefix = slashIdx === -1 ? totalBits : Number(cidrRaw.slice(slashIdx + 1));
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > totalBits) {
    return false;
  }

  if (prefix === 0) {
    return true;
  }

  const ipInt = ipVer === 4 ? ipv4ToInt(ip) : ipv6ToInt(ip);
  const cidrInt = cidrVer === 4 ? ipv4ToInt(cidrIp) : ipv6ToInt(cidrIp);
  const shift = BigInt(totalBits - prefix);
  return (ipInt >> shift) === (cidrInt >> shift);
}

function isTrustedProxy(ip: string, cidrs: readonly string[]): boolean {
  return cidrs.some((cidr) => isIpInCidr(ip, cidr));
}

export function resolveClientIp(c: Context<AppEnv>): string {
  let peerIp = '127.0.0.1';
  try {
    const info = getConnInfo(c);
    if (info.remote.address) {
      peerIp = normalizeIp(info.remote.address);
    }
  } catch {
    // No underlying socket in app.request() unit/integration tests
  }

  const trustedCidrs = getEnv().TRUSTED_PROXY_CIDRS;
  if (trustedCidrs.length === 0 || !isTrustedProxy(peerIp, trustedCidrs)) {
    return peerIp;
  }

  const xff = c.req.header('x-forwarded-for');
  if (!xff) {
    return peerIp;
  }

  const hops = xff
    .split(',')
    .map((entry) => normalizeIp(entry))
    .filter((entry) => entry.length > 0 && isIP(entry) !== 0);

  if (hops.length === 0) {
    return peerIp;
  }

  for (let i = hops.length - 1; i >= 0; i -= 1) {
    const hop = hops[i];
    if (hop && !isTrustedProxy(hop, trustedCidrs)) {
      return hop;
    }
  }

  return hops[0] ?? peerIp;
}

export interface SlidingWindowLimiterOptions {
  windowMs: number;
  maxRequests: number;
  keyGenerator: (c: Context<AppEnv>) => string | null;
}

export interface SlidingWindowLimiter {
  middleware: MiddlewareHandler<AppEnv>;
  reset: () => void;
}

const activeLimiters: SlidingWindowLimiter[] = [];

/**
 * Creates an in-memory sliding-window rate limiter middleware.
 */
export function createSlidingWindowLimiter(
  options: SlidingWindowLimiterOptions,
): SlidingWindowLimiter {
  const buckets = new Map<string, number[]>();

  const middleware: MiddlewareHandler<AppEnv> = async (c, next) => {
    const key = options.keyGenerator(c);
    if (!key) {
      await next();
      return;
    }

    const now = Date.now();
    const cutoff = now - options.windowMs;
    const existing = buckets.get(key) ?? [];
    const active = existing.filter((ts) => ts > cutoff);

    if (active.length >= options.maxRequests) {
      const oldest = active[0] ?? now;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
      buckets.set(key, active);
      c.header('Retry-After', String(retryAfterSeconds));
      throw new AppError(ErrorCode.RATE_LIMITED, 'Too many requests, please try again later', {
        retryAfterSeconds,
      });
    }

    active.push(now);
    buckets.set(key, active);

    // Prevent unbounded growth on idle keys
    if (buckets.size > 10_000) {
      for (const [bucketKey, timestamps] of buckets.entries()) {
        const latest = timestamps[timestamps.length - 1] ?? 0;
        if (latest <= cutoff) {
          buckets.delete(bucketKey);
        }
      }
    }

    await next();
  };

  const limiter: SlidingWindowLimiter = {
    middleware,
    reset: () => buckets.clear(),
  };

  activeLimiters.push(limiter);
  return limiter;
}

const MUTATING_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

const authLimiter = createSlidingWindowLimiter({
  windowMs: 60_000,
  maxRequests: 10,
  keyGenerator: (c) => `auth:${resolveClientIp(c)}`,
});

const userMutateLimiter = createSlidingWindowLimiter({
  windowMs: 60_000,
  maxRequests: 60,
  keyGenerator: (c) => {
    if (!MUTATING_METHODS.has(c.req.method.toUpperCase())) {
      return null;
    }
    const user = c.get('user');
    return user ? `user:${user.id}` : null;
  },
});

export const authRateLimit: MiddlewareHandler<AppEnv> = authLimiter.middleware;
export const userMutateRateLimit: MiddlewareHandler<AppEnv> = userMutateLimiter.middleware;

/**
 * Resets all in-memory rate limit buckets (intended for automated tests).
 */
export function resetRateLimiters(): void {
  for (const limiter of activeLimiters) {
    limiter.reset();
  }
}
