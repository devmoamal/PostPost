import { describe, expect, test } from 'bun:test';
import { getWeightedTweetLength, isValidTweetContent } from './tweetLength';

describe('getWeightedTweetLength', () => {
  test('counts plain ASCII text as weight 1 per character', () => {
    const result = getWeightedTweetLength('Hello, world!');
    expect(result).toEqual({
      weightedLength: 13,
      isValid: true,
      remaining: 267,
    });
  });

  test('counts long HTTP and HTTPS URLs (>100 chars) as 23 weighted chars', () => {
    const longHttpsUrl = `https://example.com/${'a'.repeat(120)}?q=1`;
    const longHttpUrl = `http://example.org/${'b'.repeat(110)}`;
    expect(longHttpsUrl.length).toBeGreaterThan(100);
    expect(longHttpUrl.length).toBeGreaterThan(100);

    expect(getWeightedTweetLength(longHttpsUrl)).toEqual({
      weightedLength: 23,
      isValid: true,
      remaining: 257,
    });

    expect(getWeightedTweetLength(`See ${longHttpUrl}.`)).toEqual({
      weightedLength: 4 + 23 + 1,
      isValid: true,
      remaining: 252,
    });
  });

  test('trims trailing sentence punctuation from URLs and counts it separately', () => {
    const result = getWeightedTweetLength('(https://x.com/postpostapp/status/1234567890)?!');
    // '(' (1) + URL (23) + ')?!' (3) = 27
    expect(result).toEqual({
      weightedLength: 27,
      isValid: true,
      remaining: 253,
    });
  });

  test('counts emojis as weight 2', () => {
    expect(getWeightedTweetLength('🚀🔥')).toEqual({
      weightedLength: 4,
      isValid: true,
      remaining: 276,
    });

    const maxEmojis = '😀'.repeat(140);
    expect(getWeightedTweetLength(maxEmojis)).toEqual({
      weightedLength: 280,
      isValid: true,
      remaining: 0,
    });

    const overEmojis = '😀'.repeat(141);
    expect(getWeightedTweetLength(overEmojis)).toEqual({
      weightedLength: 282,
      isValid: false,
      remaining: -2,
    });
  });

  test('counts Arabic characters as weight 1', () => {
    const arabic = 'مرحبا بكم في عالم البرمجة';
    expect(getWeightedTweetLength(arabic)).toEqual({
      weightedLength: arabic.length,
      isValid: true,
      remaining: 280 - arabic.length,
    });

    const arabic280 = 'م'.repeat(280);
    expect(getWeightedTweetLength(arabic280)).toEqual({
      weightedLength: 280,
      isValid: true,
      remaining: 0,
    });
  });

  test('counts CJK characters as weight 2', () => {
    const cjk = '你好世界';
    expect(getWeightedTweetLength(cjk)).toEqual({
      weightedLength: 8,
      isValid: true,
      remaining: 272,
    });

    const cjk140 = '中'.repeat(140);
    expect(getWeightedTweetLength(cjk140)).toEqual({
      weightedLength: 280,
      isValid: true,
      remaining: 0,
    });

    const cjk140PlusAscii = `${cjk140}a`;
    expect(getWeightedTweetLength(cjk140PlusAscii)).toEqual({
      weightedLength: 281,
      isValid: false,
      remaining: -1,
    });
  });

  test('rejects empty and whitespace-only strings', () => {
    expect(getWeightedTweetLength('')).toEqual({
      weightedLength: 0,
      isValid: false,
      remaining: 280,
    });
    expect(isValidTweetContent('')).toBe(false);
    expect(isValidTweetContent('   \n\t  ')).toBe(false);
  });

  test('enforces exact 280 vs 281 boundary', () => {
    const exactly280 = 'a'.repeat(280);
    const over281 = 'a'.repeat(281);

    expect(getWeightedTweetLength(exactly280)).toEqual({
      weightedLength: 280,
      isValid: true,
      remaining: 0,
    });
    expect(isValidTweetContent(exactly280)).toBe(true);

    expect(getWeightedTweetLength(over281)).toEqual({
      weightedLength: 281,
      isValid: false,
      remaining: -1,
    });
    expect(isValidTweetContent(over281)).toBe(false);
  });

  test('normalizes text using NFC before counting', () => {
    // NFD 'e' + combining acute accent normalizes to NFC 'é' (weight 1)
    const nfd = 'Cafe\u0301';
    expect(getWeightedTweetLength(nfd)).toEqual({
      weightedLength: 4,
      isValid: true,
      remaining: 276,
    });
  });
});
