export const MAX_TWEET_WEIGHTED_LENGTH = 280;
export const TWEET_URL_WEIGHT = 23;

const URL_REGEX = /https?:\/\/[^\s/$.?#].[^\s]*/gi;
const TRAILING_PUNCTUATION_REGEX = /[.,!?)\]]+$/;

const WEIGHT_ONE_RANGES: ReadonlyArray<readonly [number, number]> = [
  [0, 4351],
  [8192, 8205],
  [8208, 8223],
  [8242, 8247],
];

export interface WeightedTweetLengthResult {
  weightedLength: number;
  isValid: boolean;
  remaining: number;
}

function getCodePointWeight(codePoint: number): number {
  for (const [min, max] of WEIGHT_ONE_RANGES) {
    if (codePoint >= min && codePoint <= max) {
      return 1;
    }
  }
  return 2;
}

/**
 * Computes X (Twitter) v3 weighted character length for tweet content.
 * Normalizes with NFC, counts each HTTP/HTTPS URL as 23 weighted characters,
 * and weights remaining code points as 1 or 2 according to X's v3 ranges.
 */
export function getWeightedTweetLength(text: string): WeightedTweetLengthResult {
  const normalized = text.normalize('NFC');
  let weightedLength = 0;
  let remainingText = '';
  let lastIndex = 0;

  for (const match of normalized.matchAll(URL_REGEX)) {
    const matchIndex = match.index ?? 0;
    const rawMatch = match[0];
    const url = rawMatch.replace(TRAILING_PUNCTUATION_REGEX, '');
    const trailing = rawMatch.slice(url.length);

    remainingText += normalized.slice(lastIndex, matchIndex);
    if (/^https?:\/\/.+/i.test(url)) {
      weightedLength += TWEET_URL_WEIGHT;
      remainingText += trailing;
    } else {
      remainingText += rawMatch;
    }
    lastIndex = matchIndex + rawMatch.length;
  }

  remainingText += normalized.slice(lastIndex);

  for (const char of remainingText) {
    const codePoint = char.codePointAt(0);
    if (codePoint !== undefined) {
      weightedLength += getCodePointWeight(codePoint);
    }
  }

  const remaining = MAX_TWEET_WEIGHTED_LENGTH - weightedLength;
  const isValid =
    normalized.trim().length >= 1 && weightedLength <= MAX_TWEET_WEIGHTED_LENGTH;

  return {
    weightedLength,
    isValid,
    remaining,
  };
}

/**
 * Returns true if the text is non-empty (after trimming) and within X's 280 weighted character limit.
 */
export function isValidTweetContent(text: string): boolean {
  return getWeightedTweetLength(text).isValid;
}
