import crypto from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { isRedisReady, redis } from '../config/redis';
import { ApiError } from '../utils/ApiError';
import { verifyAccessToken } from '../utils/jwt';

/*
 * Fixed-window rate limit: "at most `limit` requests per `windowSeconds`" for each caller.
 *
 * In Redis it is one counter per caller:
 *   INCR  rl:global:ip:1.2.3.4        -> adds 1 and returns the new count
 *   EXPIRE (only on the first hit)   -> the counter disappears after the window, resetting the limit
 *
 * INCR and EXPIRE are sent as one small script so Redis runs them as a single step.
 * Without that, a crash between the two commands could leave a counter that never expires.
 */
const SCRIPT = `
local current = redis.call('INCR', KEYS[1])
if current == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return { current, redis.call('TTL', KEYS[1]) }
`;

interface Options {
  name: string; // each name has its own counters, so a busy route does not use up another route's allowance
  limit: number;
  windowSeconds: number;
  key?: (req: Request) => string; // who is being counted; defaults to the IP address
}

/*
 * A whole campus can sit behind one public IP, so counting by IP alone lets one person use up
 * everybody's allowance. These keys count something narrower where the request allows it.
 */
const byIp = (req: Request) => `ip:${req.ip}`;

// Signed-in callers are counted per account. The token is verified, so a made-up one cannot buy a fresh counter.
export function byUserOrIp(req: Request) {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    try {
      return `user:${verifyAccessToken(header.slice(7)).sub}`;
    } catch {
      // invalid or expired token: fall back to the IP
    }
  }
  return byIp(req);
}

// Login guesses are counted per account *and* IP, so a classmate's typos do not lock you out
export function byEmailAndIp(req: Request) {
  const email: unknown = req.body?.email;
  if (typeof email !== 'string') return byIp(req);
  // hashed: keeps addresses out of Redis and keys short
  const hash = crypto.createHash('sha1').update(email.trim().toLowerCase()).digest('hex');
  return `email:${hash}:${byIp(req)}`;
}

export function rateLimit({ name, limit, windowSeconds, key = byIp }: Options) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (env.RATE_LIMIT === 'off' && env.NODE_ENV !== 'production') return next(); // for load tests
    if (!redis || !isRedisReady()) return next(); // no Redis: no limiting

    let retryAfter: number | null = null;
    try {
      const [count, ttl] = (await redis.eval(SCRIPT, 1, `rl:${name}:${key(req)}`, windowSeconds)) as [number, number];
      res.set({
        'RateLimit-Limit': String(limit),
        'RateLimit-Remaining': String(Math.max(0, limit - count)),
        'RateLimit-Reset': String(ttl),
      });
      if (count > limit) retryAfter = ttl;
    } catch {
      return next(); // "fail open": if Redis breaks, let the request through rather than block everybody
    }

    if (retryAfter !== null) {
      res.set('Retry-After', String(retryAfter));
      return next(new ApiError(429, 'Too many requests. Please slow down and try again shortly.'));
    }
    next();
  };
}
