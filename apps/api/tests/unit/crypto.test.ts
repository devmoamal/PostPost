import { describe, expect, test } from 'bun:test';
import {
  buildKeyRing,
  decryptWithKeyRing,
  deriveCodeChallenge,
  encryptWithKeyRing,
  generateApiKey,
  generateCodeVerifier,
  timingSafeStringEqual,
} from '@/lib/crypto';

const KEY_0 = `k0:${Buffer.alloc(32, 1).toString('base64')}`;
const KEY_1 = `k1:${Buffer.alloc(32, 2).toString('base64')}`;

describe('crypto helpers', () => {
  test('encrypts and decrypts with AES-256-GCM and AAD', () => {
    const ring = buildKeyRing(KEY_1, [KEY_0]);
    const aad = 'social_accounts:01900000-0000-7000-8000-000000000001:access_token_encrypted';
    const ciphertext = encryptWithKeyRing('secret-oauth-token', aad, ring);

    expect(ciphertext.startsWith('v1:k1:')).toBe(true);
    expect(decryptWithKeyRing(ciphertext, aad, ring)).toBe('secret-oauth-token');
    expect(() => decryptWithKeyRing(ciphertext, 'wrong-aad', ring)).toThrow();
  });

  test('supports decrypting rotated ENCRYPTION_PREVIOUS_KEYS', () => {
    const oldRing = buildKeyRing(KEY_0, []);
    const newRing = buildKeyRing(KEY_1, [KEY_0]);
    const aad = 'oauth_cookie:user-1';

    const oldCipher = encryptWithKeyRing('legacy-payload', aad, oldRing);
    expect(oldCipher.startsWith('v1:k0:')).toBe(true);
    expect(decryptWithKeyRing(oldCipher, aad, newRing)).toBe('legacy-payload');
  });

  test('generates pp_live_ API keys, timing-safe equality, and PKCE S256', () => {
    const apiKey = generateApiKey();
    expect(apiKey.rawKey).toMatch(/^pp_live_[0-9a-f]{32}$/);
    expect(apiKey.keyPrefix).toBe(apiKey.rawKey.slice(0, 12));
    expect(apiKey.keyHash).toHaveLength(64);

    expect(timingSafeStringEqual('abc-123', 'abc-123')).toBe(true);
    expect(timingSafeStringEqual('abc-123', 'abc-124')).toBe(false);
    expect(timingSafeStringEqual('short', 'much-longer-string')).toBe(false);

    const verifier = generateCodeVerifier();
    const challenge = deriveCodeChallenge(verifier);
    expect(verifier.length).toBeGreaterThanOrEqual(43);
    expect(challenge.length).toBe(43);
  });
});
