import { sql } from '../config/db.js';
import { buildInsert, buildSetClause, likePattern } from '../utils/sqlHelpers.js';
import { notFound } from '../utils/httpError.js';
import { deleteFiles } from '../config/storage.js';

// Never send the storage key to the client: cover letter files are
// private and must be downloaded through the backend.
function toJobResponse(job) {
  const { cover_letter_file_path, ...rest } = job;
  return { ...rest, has_cover_letter_file: Boolean(cover_letter_file_path) };
}

// Allowed sort fields → SQL. Only these strings are ever put into ORDER BY.
const SORT_COLUMNS = {
  job_title: 'lower(j.job_title)',
  company_name: 'lower(c.company_name)',
  applied_status: 'j.applied_status',
  deadline: 'j.deadline',
  planned_apply_date: 'j.planned_apply_date',
  applied_date: 'j.applied_date',
  offer_respond_by: 'j.offer_respond_by',
  next_interview: 'ni.interview_date',
  created_at: 'j.created_at',
  updated_at: 'j.updated_at',
};

// Each job's next upcoming interview (or null), joined into list queries.
const NEXT_INTERVIEW_JOIN = `
  LEFT JOIN LATERAL (
    SELECT i.interview_date, i.interview_type, i.title, i.format
    FROM interviews i
    WHERE i.job_id = j.id AND i.interview_date >= now()
    ORDER BY i.interview_date
    LIMIT 1
  ) ni ON true`;

// GET /api/jobs?page&limit&search&status&job_source&job_type&work_arrangement&sort&order
export async function listJobs(req, res) {
  const { page, limit, search, status, job_source, job_type, work_arrangement, cover_letter, sort, order } =
    req.valid.query;

  const where = ['j.user_id = $1'];
  const params = [req.user.id];
  const addParam = (value) => {
    params.push(value);
    return `$${params.length}`;
  };

  if (status) where.push(`j.applied_status = ${addParam(status)}`);
  if (job_source) where.push(`j.job_source = ${addParam(job_source)}`);
  if (job_type) where.push(`j.job_type = ${addParam(job_type)}`);
  if (work_arrangement) where.push(`j.work_arrangement = ${addParam(work_arrangement)}`);
  const HAS_LETTER = `(j.cover_letter_file_path IS NOT NULL OR coalesce(btrim(j.cover_letter), '') <> '')`;
  if (cover_letter === 'with') where.push(HAS_LETTER);
  if (cover_letter === 'missing') where.push(`NOT ${HAS_LETTER}`);

  if (search) {
    const p = addParam(likePattern(search));
    where.push(`(
      j.job_title ILIKE ${p} OR j.job_description ILIKE ${p} OR j.job_url ILIKE ${p}
      OR j.location ILIKE ${p} OR j.cover_letter ILIKE ${p} OR j.job_source ILIKE ${p}
      OR j.applied_status ILIKE ${p} OR j.work_arrangement ILIKE ${p} OR j.job_type ILIKE ${p}
      OR c.company_name ILIKE ${p} OR c.industry ILIKE ${p} OR c.location ILIKE ${p}
      OR EXISTS (SELECT 1 FROM notes n WHERE n.job_id = j.id AND n.note ILIKE ${p})
      OR EXISTS (SELECT 1 FROM contacts ct WHERE ct.job_id = j.id AND (ct.name ILIKE ${p} OR ct.email ILIKE ${p}))
    )`);
  }

  const whereSql = `WHERE ${where.join(' AND ')}`;
  const orderBy = `${SORT_COLUMNS[sort]} ${order === 'asc' ? 'ASC' : 'DESC'} NULLS LAST, j.id`;
  const countParams = [...params];
  const limitRef = addParam(limit);
  const offsetRef = addParam((page - 1) * limit);

  const [rows, [{ total }]] = await Promise.all([
    sql.query(
      `SELECT j.id, j.company_id, c.company_name, j.job_title, j.job_url, j.job_source, j.applied_status,
              j.planned_apply_date, j.applied_date, j.deadline, j.location, j.work_arrangement, j.job_type,
              j.salary_min, j.salary_max, j.salary_period, j.offer_respond_by, j.withdrawal_reason,
              j.rejection_stage, j.status_changed_at, j.created_at, j.updated_at,
              (j.cover_letter_file_path IS NOT NULL) AS has_cover_letter_file,
              (coalesce(btrim(j.cover_letter), '') <> '') AS has_cover_letter_text,
              left(j.cover_letter, 280) AS cover_letter_excerpt,
              ni.interview_date AS next_interview_date, ni.interview_type AS next_interview_type,
              ni.title AS next_interview_title, ni.format AS next_interview_format,
              (SELECT ct.name FROM contacts ct WHERE ct.job_id = j.id ORDER BY ct.name LIMIT 1) AS primary_contact
       FROM jobs j JOIN company c ON c.id = j.company_id ${NEXT_INTERVIEW_JOIN}
       ${whereSql} ORDER BY ${orderBy} LIMIT ${limitRef} OFFSET ${offsetRef}`,
      params,
    ),
    sql.query(`SELECT count(*)::int AS total FROM jobs j JOIN company c ON c.id = j.company_id ${whereSql}`, countParams),
  ]);

  res.json({
    data: rows,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
}

// GET /api/jobs/stats?date=YYYY-MM-DD
// Per-status counts (All Jobs tabs) and the hero numbers on each status page.
export async function getJobStats(req, res) {
  const userId = req.user.id;
  const today = req.valid.query.date ?? null;

  const [[stats], rejectedByStage] = await Promise.all([
    sql`
      WITH d AS (SELECT COALESCE(${today}::date, current_date) AS today)
      SELECT
        count(*)::int AS total,
        count(*) FILTER (WHERE applied_status = 'Saved')::int        AS saved,
        count(*) FILTER (WHERE applied_status = 'Applied')::int      AS applied,
        count(*) FILTER (WHERE applied_status = 'Interviewing')::int AS interviewing,
        count(*) FILTER (WHERE applied_status = 'Offer')::int        AS offer,
        count(*) FILTER (WHERE applied_status = 'Rejected')::int     AS rejected,
        count(*) FILTER (WHERE applied_status = 'Withdrawn')::int    AS withdrawn,
        count(*) FILTER (WHERE applied_status = 'Saved' AND deadline >= d.today AND deadline < d.today + 7)::int AS saved_deadlines_7d,
        count(*) FILTER (WHERE applied_status = 'Saved' AND planned_apply_date >= d.today AND planned_apply_date < d.today + 7)::int AS saved_planned_7d,
        round(avg(d.today - applied_date) FILTER (WHERE applied_status = 'Applied' AND applied_date IS NOT NULL))::int AS applied_avg_wait_days,
        count(*) FILTER (WHERE applied_status = 'Applied' AND applied_date <= d.today - 7)::int AS applied_quiet_7d,
        max(coalesce(salary_max, salary_min)) FILTER (WHERE applied_status = 'Offer') AS offer_highest_salary,
        min(offer_respond_by) FILTER (WHERE applied_status = 'Offer' AND offer_respond_by >= d.today) AS offer_first_respond_by,
        count(*) FILTER (WHERE applied_status = 'Withdrawn' AND status_changed_at >= date_trunc('quarter', d.today))::int AS withdrawn_this_quarter,
        count(*) FILTER (WHERE applied_status = 'Withdrawn'
          AND EXISTS (SELECT 1 FROM interviews i WHERE i.job_id = jobs.id))::int AS withdrawn_after_interviews,
        count(*) FILTER (WHERE applied_status <> 'Saved' AND applied_date > d.today - 7 AND applied_date <= d.today)::int AS applied_this_week
      FROM jobs CROSS JOIN d
      WHERE user_id = ${userId}`,
    sql`
      SELECT coalesce(rejection_stage, 'Not recorded') AS stage, count(*)::int AS count
      FROM jobs WHERE user_id = ${userId} AND applied_status = 'Rejected'
      GROUP BY 1 ORDER BY 2 DESC`,
  ]);

  const [interviewStats] = await sql`
    WITH d AS (SELECT COALESCE(${today}::date, current_date) AS today)
    SELECT
      count(*) FILTER (WHERE i.interview_date::date >= d.today AND i.interview_date::date < d.today + 7)::int AS next_7d,
      min(i.interview_date) FILTER (WHERE i.interview_date >= now()) AS next_at
    FROM interviews i JOIN jobs j ON j.id = i.job_id CROSS JOIN d
    WHERE j.user_id = ${userId}`;

  res.json({
    counts: {
      All: stats.total,
      Saved: stats.saved,
      Applied: stats.applied,
      Interviewing: stats.interviewing,
      Offer: stats.offer,
      Rejected: stats.rejected,
      Withdrawn: stats.withdrawn,
    },
    appliedThisWeek: stats.applied_this_week,
    saved: { deadlinesNext7Days: stats.saved_deadlines_7d, plannedNext7Days: stats.saved_planned_7d },
    applied: { averageWaitDays: stats.applied_avg_wait_days, quietOver7Days: stats.applied_quiet_7d },
    interviewing: { interviewsNext7Days: interviewStats.next_7d, nextInterviewAt: interviewStats.next_at },
    offer: { highestSalary: stats.offer_highest_salary, firstRespondBy: stats.offer_first_respond_by },
    rejected: { byStage: rejectedByStage },
    withdrawn: { thisQuarter: stats.withdrawn_this_quarter, afterInterviews: stats.withdrawn_after_interviews },
  });
}

// GET /api/jobs/:id: job with its company, contacts, interviews and notes
export async function getJob(req, res) {
  const userId = req.user.id;
  const { id } = req.valid.params;

  const [job] = await sql`
    SELECT j.*, jsonb_build_object(
      'id', c.id, 'company_name', c.company_name, 'about', c.about,
      'website', c.website, 'industry', c.industry, 'location', c.location
    ) AS company
    FROM jobs j JOIN company c ON c.id = j.company_id
    WHERE j.id = ${id} AND j.user_id = ${userId}`;
  if (!job) throw notFound('Job');

  const [contacts, interviews, notes] = await Promise.all([
    // Contacts linked to this job, plus company contacts not tied to a job.
    sql`SELECT id, company_id, job_id, name, role, email, job_title, phone, last_contacted, notes FROM contacts
        WHERE user_id = ${userId}
          AND (job_id = ${id} OR (job_id IS NULL AND company_id = ${job.company_id}))
        ORDER BY name`,
    sql`SELECT * FROM interviews WHERE job_id = ${id} ORDER BY interview_date`,
    sql`SELECT * FROM notes WHERE job_id = ${id} ORDER BY created_at DESC`,
  ]);

  res.json({ job: { ...toJobResponse(job), contacts, interviews, notes } });
}

// POST /api/jobs
export async function createJob(req, res) {
  const { columns, placeholders, values } = buildInsert({ user_id: req.user.id, ...req.valid.body });
  // The (company_id, user_id) foreign key rejects another user's company.
  const [job] = await sql.query(`INSERT INTO jobs (${columns}) VALUES (${placeholders}) RETURNING *`, values);
  res.status(201).json({ job: toJobResponse(job) });
}

// PATCH /api/jobs/:id
export async function updateJob(req, res) {
  const { setClause, values } = buildSetClause(req.valid.body, 3);
  const [job] = await sql.query(
    `UPDATE jobs SET ${setClause} WHERE id = $1 AND user_id = $2 RETURNING *`,
    [req.valid.params.id, req.user.id, ...values],
  );
  if (!job) throw notFound('Job');
  res.json({ job: toJobResponse(job) });
}

// DELETE /api/jobs/:id: also deletes its interviews and notes (ON DELETE CASCADE)
// and its cover letter file in storage.
export async function deleteJob(req, res) {
  const [job] = await sql`
    DELETE FROM jobs WHERE id = ${req.valid.params.id} AND user_id = ${req.user.id}
    RETURNING id, cover_letter_file_path`;
  if (!job) throw notFound('Job');
  await deleteFiles([job.cover_letter_file_path]);
  res.status(204).end();
}
