// Neon serverless Postgres over HTTP. Each query is a single HTTP request,
// which suits Vercel serverless functions (no connection pool to manage).
//
// Usage:
//   await sql`SELECT * FROM jobs WHERE id = ${id}`      // tagged template, auto-parameterised
//   await sql.query('SELECT ... WHERE id = $1', [id])   // for dynamically built SQL
import { neon, types } from '@neondatabase/serverless';
import { env } from './env.js';

// Return DATE columns (deadline, applied_date, ...) as 'YYYY-MM-DD' strings
// instead of JS Dates, which would shift by the server's time zone.
const DATE_OID = 1082;
types.setTypeParser(DATE_OID, (value) => value);

export const sql = neon(env.DATABASE_URL);
