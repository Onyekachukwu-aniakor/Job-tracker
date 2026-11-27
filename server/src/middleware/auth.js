// requireAuth: reads the JWT from the httpOnly "token" cookie, verifies it,
// and sets req.user = { id }. Every route except /api/auth/* (public ones)
// and /api/health goes through this.
//
// It also checks the token's version ("tv") against users.token_version, which
// a password reset increments. One primary-key lookup per request, so a reset
// signs out every device right away and a deleted account stops working.
import { sql } from '../config/db.js';
import { AUTH_COOKIE_NAME } from '../config/constants.js';
import { clearAuthCookie, verifyToken } from '../utils/authToken.js';
import { HttpError } from '../utils/httpError.js';

const SESSION_ENDED = 'Your session has ended. Please log in again.';

export async function requireAuth(req, res, next) {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token) return next(new HttpError(401, 'Not logged in'));

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    return next(new HttpError(401, 'Session expired or invalid. Please log in again.'));
  }

  const [user] = await sql`SELECT token_version FROM users WHERE id = ${payload.sub}`;
  // Tokens issued before migration 009 have no "tv"; they count as version 0.
  if (!user || user.token_version !== (payload.tv ?? 0)) {
    clearAuthCookie(res);
    return next(new HttpError(401, SESSION_ENDED));
  }

  req.user = { id: payload.sub };
  next();
}
