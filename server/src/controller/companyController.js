import { sql } from '../config/db.js';
import { buildInsert, buildSetClause, likePattern } from '../utils/sqlHelpers.js';
import { notFound } from '../utils/httpError.js';

// GET /api/companies?search=: for the company picker on the job form
export async function listCompanies(req, res) {
  const { search } = req.valid.query;
  const pattern = search ? likePattern(search) : null;
  const companies = await sql`
    SELECT c.*,
      (SELECT count(*)::int FROM jobs j WHERE j.company_id = c.id) AS job_count,
      (SELECT count(*)::int FROM contacts ct WHERE ct.company_id = c.id) AS contact_count,
      (SELECT count(*)::int FROM interviews i JOIN jobs j ON j.id = i.job_id WHERE j.company_id = c.id) AS interview_count,
      (SELECT coalesce(jsonb_agg(DISTINCT j.applied_status), '[]'::jsonb) FROM jobs j WHERE j.company_id = c.id) AS statuses,
      (SELECT max(j.updated_at) FROM jobs j WHERE j.company_id = c.id) AS last_activity
    FROM company c
    WHERE c.user_id = ${req.user.id}
      AND (${pattern}::text IS NULL OR c.company_name ILIKE ${pattern})
    ORDER BY lower(c.company_name)`;
  res.json({ data: companies });
}

// GET /api/companies/:id: company with its jobs and contacts
export async function getCompany(req, res) {
  const userId = req.user.id;
  const { id } = req.valid.params;

  const [company] = await sql`SELECT * FROM company WHERE id = ${id} AND user_id = ${userId}`;
  if (!company) throw notFound('Company');

  const [jobs, contacts] = await Promise.all([
    sql`SELECT id, job_title, applied_status, applied_date, deadline, location, created_at, updated_at
        FROM jobs WHERE company_id = ${id} AND user_id = ${userId} ORDER BY updated_at DESC`,
    sql`SELECT id, company_id, job_id, name, role, email, job_title, phone, last_contacted
        FROM contacts WHERE company_id = ${id} AND user_id = ${userId} ORDER BY name`,
  ]);

  res.json({ company: { ...company, jobs, contacts } });
}

// POST /api/companies
export async function createCompany(req, res) {
  const { columns, placeholders, values } = buildInsert({ user_id: req.user.id, ...req.valid.body });
  const [company] = await sql.query(`INSERT INTO company (${columns}) VALUES (${placeholders}) RETURNING *`, values);
  res.status(201).json({ company });
}

// PATCH /api/companies/:id
export async function updateCompany(req, res) {
  const { setClause, values } = buildSetClause(req.valid.body, 3);
  const [company] = await sql.query(
    `UPDATE company SET ${setClause} WHERE id = $1 AND user_id = $2 RETURNING *`,
    [req.valid.params.id, req.user.id, ...values],
  );
  if (!company) throw notFound('Company');
  res.json({ company });
}
