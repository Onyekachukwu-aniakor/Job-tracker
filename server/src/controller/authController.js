import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import { sql } from '../config/db.js';
import { env } from '../config/env.js';
import { sendPasswordResetEmail } from '../config/resend.js';
import { setAuthCookie, clearAuthCookie } from '../utils/authToken.js';
import { HttpError } from '../utils/httpError.js';

const BCRYPT_ROUNDS = 12;
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

// Compared against when the email doesn't exist, so a login for an unknown
// email takes as long as one with a wrong password (no account enumeration).
let dummyHash;
const getDummyHash = async () => (dummyHash ??= await bcrypt.hash('not-a-real-password', BCRYPT_ROUNDS));

// POST /api/auth/register
export async function register(req, res) {
  const { name, email, password } = req.valid.body;
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  let user;
  try {
    [user] = await sql`
      INSERT INTO users (name, email, password_hash)
      VALUES (${name}, ${email}, ${passwordHash})
      RETURNING id, name, email, created_at, token_version`;
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'An account with this email already exists');
    throw err;
  }

  const { token_version, ...publicUser } = user;
  setAuthCookie(res, user.id, token_version);
  res.status(201).json({ user: publicUser });
}

// POST /api/auth/login
export async function login(req, res) {
  const { email, password } = req.valid.body;
  const [user] = await sql`
    SELECT id, name, email, password_hash, token_version, created_at
    FROM users WHERE lower(email) = lower(${email})`;

  const valid = await bcrypt.compare(password, user?.password_hash ?? (await getDummyHash()));
  if (!user || !valid) throw new HttpError(401, 'Incorrect email or password');

  setAuthCookie(res, user.id, user.token_version);
  const { password_hash: _hash, token_version: _tv, ...publicUser } = user;
  res.json({ user: publicUser });
}

// POST /api/auth/logout
export function logout(_req, res) {
  clearAuthCookie(res);
  res.json({ message: 'Logged out' });
}

// GET /api/auth/me
export async function me(req, res) {
  const [user] = await sql`SELECT id, name, email, created_at FROM users WHERE id = ${req.user.id}`;
  if (!user) {
    clearAuthCookie(res);
    throw new HttpError(401, 'Account no longer exists');
  }
  res.json({ user });
}

// POST /api/auth/forgot-password
// Always returns the same response, whether or not the email has an account.
export async function forgotPassword(req, res) {
  const { email } = req.valid.body;
  const [user] = await sql`SELECT id, name, email FROM users WHERE lower(email) = lower(${email})`;

  if (user) {
    const token = crypto.randomBytes(32).toString('hex');
    const minutes = env.PASSWORD_RESET_TTL_MINUTES;

    // Invalidate older unused links, then store a hash of the new token.
    await sql.transaction([
      sql`UPDATE password_resets SET used_at = now() WHERE user_id = ${user.id} AND used_at IS NULL`,
      sql`INSERT INTO password_resets (user_id, token_hash, expires_at)
          VALUES (${user.id}, ${hashToken(token)}, now() + make_interval(mins => ${minutes}))`,
    ]);

    const resetUrl = `${env.CLIENT_URL}/reset-password?token=${token}`;
    await sendPasswordResetEmail({ to: user.email, name: user.name, resetUrl });
  }

  res.json({ message: 'If an account exists for that email, a password reset link has been sent.' });
}

// POST /api/auth/reset-password
export async function resetPassword(req, res) {
  const { token, password } = req.valid.body;
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  // One statement: claim the token (single use, not expired), set the new
  // password and bump token_version, which signs out every existing session
  // (requireAuth compares it with the version in each JWT). Two concurrent
  // requests can't both use the same token.
  const [updated] = await sql`
    WITH claimed AS (
      UPDATE password_resets
      SET used_at = now()
      WHERE token_hash = ${hashToken(token)} AND used_at IS NULL AND expires_at > now()
      RETURNING user_id
    )
    UPDATE users SET password_hash = ${passwordHash}, token_version = token_version + 1
    FROM claimed WHERE users.id = claimed.user_id
    RETURNING users.id`;

  if (!updated) throw new HttpError(400, 'This reset link is invalid or has expired');
  // This browser may hold an old session too; it's now invalid, so drop it.
  clearAuthCookie(res);
  res.json({ message: 'Password updated. You’ve been signed out everywhere, so log in with your new password.' });
}
