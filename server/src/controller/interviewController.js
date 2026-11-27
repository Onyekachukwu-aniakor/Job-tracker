// Interviews have no user_id: ownership is checked through jobs.user_id.
import { sql } from '../config/db.js';
import { buildSetClause } from '../utils/sqlHelpers.js';
import { notFound } from '../utils/httpError.js';

// GET /api/jobs/:jobId/interviews
export async function listInterviews(req, res) {
  const { jobId } = req.valid.params;
  const [job] = await sql`SELECT id FROM jobs WHERE id = ${jobId} AND user_id = ${req.user.id}`;
  if (!job) throw notFound('Job');

  const interviews = await sql`SELECT * FROM interviews WHERE job_id = ${jobId} ORDER BY interview_date`;
  res.json({ data: interviews });
}

// POST /api/jobs/:jobId/interviews
export async function createInterview(req, res) {
  const { jobId } = req.valid.params;
  const {
    interview_date,
    interview_type = null,
    outcome = 'Pending',
    title = null,
    format = null,
    duration_minutes = null,
  } = req.valid.body;

  const [interview] = await sql`
    INSERT INTO interviews (job_id, interview_date, interview_type, outcome, title, format, duration_minutes)
    SELECT ${jobId}::uuid, ${interview_date}::timestamptz, ${interview_type}::text, ${outcome}::text,
           ${title}::text, ${format}::text, ${duration_minutes}::int
    WHERE EXISTS (SELECT 1 FROM jobs WHERE id = ${jobId} AND user_id = ${req.user.id})
    RETURNING *`;
  if (!interview) throw notFound('Job');
  res.status(201).json({ interview });
}

// PATCH /api/interviews/:id
export async function updateInterview(req, res) {
  const { setClause, values } = buildSetClause(req.valid.body, 3);
  const [interview] = await sql.query(
    `UPDATE interviews i SET ${setClause}
     FROM jobs j
     WHERE i.id = $1 AND i.job_id = j.id AND j.user_id = $2
     RETURNING i.*`,
    [req.valid.params.id, req.user.id, ...values],
  );
  if (!interview) throw notFound('Interview');
  res.json({ interview });
}

// DELETE /api/interviews/:id
export async function deleteInterview(req, res) {
  const [interview] = await sql`
    DELETE FROM interviews i USING jobs j
    WHERE i.id = ${req.valid.params.id} AND i.job_id = j.id AND j.user_id = ${req.user.id}
    RETURNING i.id`;
  if (!interview) throw notFound('Interview');
  res.status(204).end();
}
