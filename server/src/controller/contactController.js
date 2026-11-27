import { sql } from '../config/db.js';
import { buildInsert, buildSetClause, likePattern } from '../utils/sqlHelpers.js';
import { notFound } from '../utils/httpError.js';

// GET /api/contacts?company_id&job_id&role&search
export async function listContacts(req, res) {
  const { company_id = null, job_id = null, role = null, search } = req.valid.query;
  const pattern = search ? likePattern(search) : null;
  const contacts = await sql`
    SELECT ct.*, c.company_name, j.job_title AS linked_job_title, j.applied_status AS linked_job_status
    FROM contacts ct
    JOIN company c ON c.id = ct.company_id
    LEFT JOIN jobs j ON j.id = ct.job_id
    WHERE ct.user_id = ${req.user.id}
      AND (${company_id}::uuid IS NULL OR ct.company_id = ${company_id})
      AND (${job_id}::uuid IS NULL OR ct.job_id = ${job_id})
      AND (${role}::text IS NULL OR ct.role = ${role})
      AND (${pattern}::text IS NULL OR ct.name ILIKE ${pattern} OR ct.email ILIKE ${pattern}
           OR ct.job_title ILIKE ${pattern} OR c.company_name ILIKE ${pattern})
    ORDER BY lower(ct.name)`;
  res.json({ data: contacts });
}

// POST /api/contacts
// The (company_id, user_id) and (job_id, user_id) foreign keys reject a
// company or job that belongs to another user.
export async function createContact(req, res) {
  const { columns, placeholders, values } = buildInsert({ user_id: req.user.id, ...req.valid.body });
  const [contact] = await sql.query(`INSERT INTO contacts (${columns}) VALUES (${placeholders}) RETURNING *`, values);
  res.status(201).json({ contact });
}

// PATCH /api/contacts/:id
export async function updateContact(req, res) {
  const { setClause, values } = buildSetClause(req.valid.body, 3);
  const [contact] = await sql.query(
    `UPDATE contacts SET ${setClause} WHERE id = $1 AND user_id = $2 RETURNING *`,
    [req.valid.params.id, req.user.id, ...values],
  );
  if (!contact) throw notFound('Contact');
  res.json({ contact });
}

// DELETE /api/contacts/:id
export async function deleteContact(req, res) {
  const [contact] = await sql`
    DELETE FROM contacts WHERE id = ${req.valid.params.id} AND user_id = ${req.user.id} RETURNING id`;
  if (!contact) throw notFound('Contact');
  res.status(204).end();
}
