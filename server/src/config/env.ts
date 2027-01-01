import 'dotenv/config';
import { z } from 'zod';

// docker-compose passes unset variables as "", which must count as "not set" (not as port 0)
const blankAsUnset = <T extends z.ZodType>(schema: T) => z.preprocess((v) => (v === '' ? undefined : v), schema);

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(5000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'silent']).optional(),
  MONGO_URI: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(16),
  JWT_REFRESH_SECRET: z.string().min(16),
  CLIENT_URL: blankAsUnset(z.url({ protocol: /^https?$/ }).default('http://localhost:5173')),
  // Optional: with no Redis the app still works, just without caching, rate limiting and the job queue
  REDIS_URL: z.string().optional(),
  DNS_SERVERS: z.string().optional(),
  // "off" is only for load testing, and is ignored in production
  RATE_LIMIT: blankAsUnset(z.enum(['on', 'off']).default('on')),
  // Optional: with no SMTP settings, emails are only printed in the worker's terminal
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: blankAsUnset(z.coerce.number().int().optional()),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  MAIL_FROM: z.string().default('CampusFlow <no-reply@campusflow.local>'),
});

// Crashes on startup with a clear error if any env var is missing/invalid
export const env = schema.parse(process.env);
