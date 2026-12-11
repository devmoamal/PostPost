import { describe, expect, it, vi } from 'vitest';
import { copyToClipboard, generateClientId } from './utils';

describe('utils LAN compatibility', () => {
  it('generateClientId falls back to getRandomValues when crypto.randomUUID is unavailable', () => {
    const originalCrypto = globalThis.crypto;
    const mockCrypto = {
      getRandomValues: (arr: Uint8Array) => {
        for (let i = 0; i < arr.length; i += 1) {
          arr[i] = i + 1;
        }
        return arr;
      },
    } as unknown as Crypto;

    vi.stubGlobal('crypto', mockCrypto);
    try {
      const id = generateClientId();
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    } finally {
      vi.stubGlobal('crypto', originalCrypto);
    }
  });

  it('copyToClipboard uses execCommand fallback when navigator.clipboard is undefined', async () => {
    const originalClipboard = navigator.clipboard;
    Object.defineProperty(navigator, 'clipboard', {
      value: undefined,
      configurable: true,
    });
    const execSpy = vi.fn(() => true);
    Object.defineProperty(document, 'execCommand', {
      value: execSpy,
      configurable: true,
    });

    try {
      await copyToClipboard('pp_live_test_key');
      expect(execSpy).toHaveBeenCalledWith('copy');
    } finally {
      Object.defineProperty(navigator, 'clipboard', {
        value: originalClipboard,
        configurable: true,
      });
    }
  });
});
