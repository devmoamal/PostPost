import pino from 'pino';

const REDACT_PATHS = [
  'req.headers["x-api-key"]',
  'req.headers.authorization',
  'req.headers.cookie',
  'headers["x-api-key"]',
  'headers.authorization',
  'headers.cookie',
  'apiKey',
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
  base: { service: 'mcp' },
  redact: {
    paths: REDACT_PATHS,
    censor: '[REDACTED]',
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});
