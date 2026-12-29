import pino from 'pino';
import { env } from './env';

const defaultLevel = { development: 'debug', test: 'silent', production: 'info' } as const;

// Readable output in development, plain JSON everywhere else (what log platforms expect)
export const logger = pino({
  level: env.LOG_LEVEL ?? defaultLevel[env.NODE_ENV],
  transport:
    env.NODE_ENV === 'development'
      ? { target: 'pino-pretty', options: { colorize: true, translateTime: 'HH:MM:ss' } }
      : undefined,
  // Never let a secret end up in a log line, even if someone logs the wrong object by mistake
  redact: {
    paths: ['req.headers.authorization', 'req.headers.cookie', '*.password', '*.accessToken', '*.refreshToken'],
    censor: '[redacted]',
  },
});
