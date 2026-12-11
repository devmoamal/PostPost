import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import { ErrorCode } from '@postpost/shared';
import { getEnv, parseEncryptionKeyEntry, type ParsedKeyEntry } from '@/config/env.config';
import { AppError } from '@/lib/errors';

const ENVELOPE_VERSION = 'v1';
const IV_LENGTH_BYTES = 12;
const TAG_LENGTH_BYTES = 16;

export interface KeyRing {
  primary: ParsedKeyEntry;
  keysByKid: ReadonlyMap<string, Buffer>;
}

/**
 * Builds an AES-256-GCM key ring from a primary key and optional previous rotation keys.
 */
export function buildKeyRing(primaryEntry: string, previousEntries: readonly string[]): KeyRing {
  const primary = parseEncryptionKeyEntry(primaryEntry);
  const map = new Map<string, Buffer>([[primary.kid, primary.key]]);

  for (const entry of previousEntries) {
    const parsed = parseEncryptionKeyEntry(entry);
    map.set(parsed.kid, parsed.key);
  }

  return { primary, keysByKid: map };
}

function getEnvKeyRing(): KeyRing {
  const env = getEnv();
  return buildKeyRing(env.ENCRYPTION_KEY, env.ENCRYPTION_PREVIOUS_KEYS);
}

/**
 * Encrypts plaintext using AES-256-GCM with AAD into `v1:<kid>:<iv>:<tag>:<ct>`.
 */
export function encryptWithKeyRing(plaintext: string, aad: string, keyRing: KeyRing): string {
  const iv = randomBytes(IV_LENGTH_BYTES);
  const cipher = createCipheriv('aes-256-gcm', keyRing.primary.key, iv, {
    authTagLength: TAG_LENGTH_BYTES,
  });
  cipher.setAAD(Buffer.from(aad, 'utf8'));

  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return [
    ENVELOPE_VERSION,
    keyRing.primary.kid,
    iv.toString('base64url'),
    tag.toString('base64url'),
    ciphertext.toString('base64url'),
  ].join(':');
}

/**
 * Decrypts a `v1:<kid>:<iv>:<tag>:<ct>` AES-256-GCM envelope verifying AAD and rotation keys.
 */
export function decryptWithKeyRing(envelope: string, aad: string, keyRing: KeyRing): string {
  const parts = envelope.split(':');
  if (parts.length !== 5) {
    throw new AppError(ErrorCode.INTERNAL_ERROR, 'Invalid encrypted payload format');
  }

  const [version, kid, ivB64, tagB64, ctB64] = parts;
  if (
    version !== ENVELOPE_VERSION ||
    !kid ||
    !ivB64 ||
    !tagB64 ||
    ctB64 === undefined
  ) {
    throw new AppError(ErrorCode.INTERNAL_ERROR, 'Malformed encrypted envelope');
  }

  const key = keyRing.keysByKid.get(kid);
  if (!key) {
    throw new AppError(ErrorCode.INTERNAL_ERROR, `Unknown encryption key ID "${kid}"`);
  }

  const iv = Buffer.from(ivB64, 'base64url');
  const tag = Buffer.from(tagB64, 'base64url');
  const ciphertext = Buffer.from(ctB64, 'base64url');

  if (iv.length !== IV_LENGTH_BYTES || tag.length !== TAG_LENGTH_BYTES) {
    throw new AppError(ErrorCode.INTERNAL_ERROR, 'Invalid encrypted envelope parameters');
  }

  try {
    const decipher = createDecipheriv('aes-256-gcm', key, iv, {
      authTagLength: TAG_LENGTH_BYTES,
    });
    decipher.setAAD(Buffer.from(aad, 'utf8'));
    decipher.setAuthTag(tag);

    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return plaintext.toString('utf8');
  } catch {
    throw new AppError(ErrorCode.INTERNAL_ERROR, 'Failed to decrypt protected payload');
  }
}

export function encryptSecret(plaintext: string, aad: string): string {
  return encryptWithKeyRing(plaintext, aad, getEnvKeyRing());
}

export function decryptSecret(envelope: string, aad: string): string {
  return decryptWithKeyRing(envelope, aad, getEnvKeyRing());
}

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

export function generateOpaqueToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

export interface GeneratedApiKey {
  rawKey: string;
  keyPrefix: string;
  keyHash: string;
}

export function generateApiKey(): GeneratedApiKey {
  const rawKey = `pp_live_${randomBytes(16).toString('hex')}`;
  return {
    rawKey,
    keyPrefix: rawKey.slice(0, 12),
    keyHash: sha256Hex(rawKey),
  };
}

/**
 * Constant-time string equality via SHA-256 digest comparison (avoids length-leak side channels).
 */
export function timingSafeStringEqual(a: string, b: string): boolean {
  const digestA = createHash('sha256').update(a, 'utf8').digest();
  const digestB = createHash('sha256').update(b, 'utf8').digest();
  return timingSafeEqual(digestA, digestB);
}

/**
 * Generates an RFC 7636 PKCE code verifier (43 base64url characters).
 */
export function generateCodeVerifier(): string {
  return randomBytes(32).toString('base64url');
}

/**
 * Derives an S256 PKCE code challenge from a code verifier.
 */
export function deriveCodeChallenge(codeVerifier: string): string {
  return createHash('sha256').update(codeVerifier, 'ascii').digest('base64url');
}
