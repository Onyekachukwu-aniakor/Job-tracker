// GET /api/search?q=: grouped results for the command palette (⌘K).
import { sql } from '../config/db.js';
import { likePattern } from '../utils/sqlHelpers.js';

const LIMIT = 5;

export async function search(req, res) {
  const userId = req.user.id;
  const p = likePattern(req.valid.query.q);

  const [jobs, companies, notes, contacts] = await Promise.all([
    sql`
      SELECT j.id, j.job_title, j.applied_status, j.location, c.company_name
      FROM jobs j JOIN company c ON c.id = j.company_id
      WHERE j.user_id = ${userId}
        AND (j.job_title ILIKE ${p} OR j.location ILIKE ${p} OR c.company_name ILIKE ${p} OR j.job_description ILIKE ${p})
      ORDER BY j.updated_at DESC LIMIT ${LIMIT}`,
    sql`
      SELECT c.id, c.company_name, c.industry, c.location,
             (SELECT count(*)::int FROM jobs j WHERE j.company_id = c.id) AS job_count
      FROM company c
      WHERE c.user_id = ${userId} AND (c.company_name ILIKE ${p} OR c.industry ILIKE ${p} OR c.location ILIKE ${p})
      ORDER BY lower(c.company_name) LIMIT ${LIMIT}`,
    sql`
      SELECT n.id, n.job_id, left(n.note, 160) AS note, n.created_at, j.job_title, c.company_name
      FROM notes n JOIN jobs j ON j.id = n.job_id JOIN company c ON c.id = j.company_id
      WHERE j.user_id = ${userId} AND n.note ILIKE ${p}
      ORDER BY n.created_at DESC LIMIT ${LIMIT}`,
    sql`
      SELECT ct.id, ct.name, ct.role, ct.job_title, ct.email, c.company_name
      FROM contacts ct JOIN company c ON c.id = ct.company_id
      WHERE ct.user_id = ${userId} AND (ct.name ILIKE ${p} OR ct.email ILIKE ${p} OR ct.job_title ILIKE ${p})
      ORDER BY lower(ct.name) LIMIT ${LIMIT}`,
  ]);

  res.json({ jobs, companies, notes, contacts });
}
