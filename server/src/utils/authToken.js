// JWT creation and the httpOnly cookie that carries it.
import jwt from 'jsonwebtoken';
import { env, isProduction } from '../config/env.js';
import { AUTH_COOKIE_NAME } from '../config/constants.js';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

const cookieOptions = {
  httpOnly: true, // not readable from browser JavaScript
  secure: isProduction, // HTTPS only in production; plain HTTP works on localhost
  sameSite: 'lax', // frontend calls /api on the same site (Vite proxy / Vercel rewrite)
  path: '/',
};

// tv = users.token_version at login. requireAuth rejects the token once a
// password reset has incremented it.
export const signToken = (userId, tokenVersion) =>
  jwt.sign({ sub: userId, tv: tokenVersion }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });

export const verifyToken = (token) => jwt.verify(token, env.JWT_SECRET);

export const setAuthCookie = (res, userId, tokenVersion) =>
  res.cookie(AUTH_COOKIE_NAME, signToken(userId, tokenVersion), { ...cookieOptions, maxAge: SEVEN_DAYS_MS });

export const clearAuthCookie = (res) => res.clearCookie(AUTH_COOKIE_NAME, cookieOptions);
