// Turns every error into a JSON response: { error: { message, details? } }.
// Express 5 forwards rejected promises from async handlers here automatically.
import { ZodError } from 'zod';
import { HttpError } from '../utils/httpError.js';

// Postgres error codes → HTTP responses (the database enforces ownership,
// fixed lists and uniqueness, see src/db/migrations/).
const PG_ERRORS = {
  '23505': [409, 'A record with this value already exists'], // unique_violation
  '23503': [400, 'A referenced record (company, job or user) was not found'], // foreign_key_violation
  '23514': [400, 'A value is outside the allowed range or list'], // check_violation
  '22P02': [400, 'Invalid input format'], // invalid_text_representation (e.g. bad uuid)
};

export function notFoundHandler(req, _res, next) {
  next(new HttpError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: {
        message: 'Validation failed',
        details: err.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      },
    });
  }

  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: { message: err.message, details: err.details } });
  }

  // Malformed JSON body from express.json()
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { message: 'Request body is not valid JSON' } });
  }

  if (err.code && PG_ERRORS[err.code]) {
    const [status, message] = PG_ERRORS[err.code];
    return res.status(status).json({ error: { message } });
  }

  console.error(err);
  res.status(500).json({ error: { message: 'Something went wrong' } });
}
