import pino from 'pino';

const REDACT_PATHS = [
  'req.headers["x-api-key"]',
  'req.headers.cookie',
  'req.headers.authorization',
  'headers["x-api-key"]',
  'headers.cookie',
  'headers.authorization',
  'password',
  'currentPassword',
  'newPassword',
  'accessToken',
  'refreshToken',
  'codeVerifier',
  'apiKey',
  '*.password',
  '*.currentPassword',
  '*.newPassword',
  '*.accessToken',
  '*.refreshToken',
  '*.codeVerifier',
  '*.apiKey',
];

function resolveLogLevel(): pino.LevelWithSilent {
  const nodeEnv = process.env.NODE_ENV;
  if (nodeEnv === 'test') {
    return 'silent';
  }
  if (nodeEnv === 'development') {
    return 'debug';
  }
  return 'info';
}

export const logger = pino({
  level: resolveLogLevel(),
  base: { service: 'api' },
  redact: {
    paths: REDACT_PATHS,
    censor: '[REDACTED]',
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});
