// Brute-force protection for the public auth endpoints.
// Note: the store is in memory, so on Vercel each serverless instance counts
// separately. It still stops simple password guessing; a shared store (e.g.
// Upstash Redis) would make it exact.
import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';

const limiter = (windowMinutes, limit, message) =>
  rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    // Local development and automated checks shouldn't trip the limits.
    skip: () => env.NODE_ENV === 'test',
    handler: (_req, res) => res.status(429).json({ error: { message } }),
  });

export const loginLimiter = limiter(15, 20, 'Too many login attempts. Wait 15 minutes and try again.');
export const registerLimiter = limiter(60, 10, 'Too many sign-ups from this network. Try again in an hour.');
export const passwordResetLimiter = limiter(15, 8, 'Too many password reset requests. Wait 15 minutes and try again.');
