// Notes have no user_id: ownership is checked through jobs.user_id.
import { sql } from '../config/db.js';
import { notFound } from '../utils/httpError.js';

// GET /api/jobs/:jobId/notes
export async function listNotes(req, res) {
  const { jobId } = req.valid.params;
  const [job] = await sql`SELECT id FROM jobs WHERE id = ${jobId} AND user_id = ${req.user.id}`;
  if (!job) throw notFound('Job');

  const notes = await sql`SELECT * FROM notes WHERE job_id = ${jobId} ORDER BY created_at DESC`;
  res.json({ data: notes });
}

// POST /api/jobs/:jobId/notes
export async function createNote(req, res) {
  const { jobId } = req.valid.params;
  const [note] = await sql`
    INSERT INTO notes (job_id, note)
    SELECT ${jobId}::uuid, ${req.valid.body.note}::text
    WHERE EXISTS (SELECT 1 FROM jobs WHERE id = ${jobId} AND user_id = ${req.user.id})
    RETURNING *`;
  if (!note) throw notFound('Job');
  res.status(201).json({ note });
}

// PATCH /api/notes/:id
export async function updateNote(req, res) {
  const [note] = await sql`
    UPDATE notes n SET note = ${req.valid.body.note}
    FROM jobs j
    WHERE n.id = ${req.valid.params.id} AND n.job_id = j.id AND j.user_id = ${req.user.id}
    RETURNING n.*`;
  if (!note) throw notFound('Note');
  res.json({ note });
}

// DELETE /api/notes/:id
export async function deleteNote(req, res) {
  const [note] = await sql`
    DELETE FROM notes n USING jobs j
    WHERE n.id = ${req.valid.params.id} AND n.job_id = j.id AND j.user_id = ${req.user.id}
    RETURNING n.id`;
  if (!note) throw notFound('Note');
  res.status(204).end();
}
