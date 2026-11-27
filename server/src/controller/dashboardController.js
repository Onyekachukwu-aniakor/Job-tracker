import { sql } from '../config/db.js';
import { COMING_SOON_DAYS } from '../config/constants.js';

// GET /api/dashboard?date=YYYY-MM-DD
// "Coming soon" = Saved jobs dated from `date` (default: today in UTC) up to
// and including date + 6 days. The client should send its local date.
export async function getDashboard(req, res) {
  const userId = req.user.id;
  const today = req.valid.query.date ?? null;

  const [[summary], upcomingDeadlines, upcomingPlannedApplications, upcomingInterviews, recentlyUpdated] = await Promise.all([
    sql`
      WITH d AS (SELECT COALESCE(${today}::date, current_date) AS today)
      SELECT
        count(*) FILTER (WHERE applied_status <> 'Saved')::int     AS total_applied,
        count(*) FILTER (WHERE applied_status = 'Saved')::int      AS saved,
        count(*) FILTER (WHERE applied_status = 'Interviewing')::int AS interviewing,
        count(*) FILTER (WHERE applied_status = 'Offer')::int      AS offers,
        count(*) FILTER (WHERE applied_status = 'Rejected')::int   AS rejected,
        count(*) FILTER (WHERE applied_status = 'Applied')::int    AS applied,
        count(*) FILTER (WHERE applied_status = 'Withdrawn')::int  AS withdrawn,
        count(*)::int                                              AS total,
        count(*) FILTER (
          WHERE applied_status <> 'Saved' AND applied_date > d.today - 7 AND applied_date <= d.today
        )::int AS applied_this_week,
        count(*) FILTER (
          WHERE applied_status = 'Saved'
            AND deadline >= d.today AND deadline < d.today + ${COMING_SOON_DAYS}::int
        )::int AS deadlines_coming_soon
      FROM jobs CROSS JOIN d
      WHERE user_id = ${userId}`,
    sql`
      WITH d AS (SELECT COALESCE(${today}::date, current_date) AS today)
      SELECT j.id, j.job_title, c.company_name, j.location, j.deadline, j.planned_apply_date, j.job_url
      FROM jobs j JOIN company c ON c.id = j.company_id CROSS JOIN d
      WHERE j.user_id = ${userId} AND j.applied_status = 'Saved'
        AND j.deadline >= d.today AND j.deadline < d.today + ${COMING_SOON_DAYS}::int
      ORDER BY j.deadline, lower(j.job_title)`,
    sql`
      WITH d AS (SELECT COALESCE(${today}::date, current_date) AS today)
      SELECT j.id, j.job_title, c.company_name, j.location, j.planned_apply_date, j.deadline, j.job_url
      FROM jobs j JOIN company c ON c.id = j.company_id CROSS JOIN d
      WHERE j.user_id = ${userId} AND j.applied_status = 'Saved'
        AND j.planned_apply_date >= d.today AND j.planned_apply_date < d.today + ${COMING_SOON_DAYS}::int
      ORDER BY j.planned_apply_date, lower(j.job_title)`,
    sql`
      SELECT i.id, i.job_id, i.interview_date, i.interview_type, i.title, i.format, i.duration_minutes,
             j.job_title, c.company_name
      FROM interviews i JOIN jobs j ON j.id = i.job_id JOIN company c ON c.id = j.company_id
      WHERE j.user_id = ${userId} AND i.interview_date >= now()
      ORDER BY i.interview_date
      LIMIT 5`,
    sql`
      SELECT j.id, j.job_title, c.company_name, j.location, j.applied_status, j.applied_date,
             j.salary_min, j.salary_max, j.salary_period, j.updated_at
      FROM jobs j JOIN company c ON c.id = j.company_id
      WHERE j.user_id = ${userId}
      ORDER BY j.updated_at DESC
      LIMIT 5`,
  ]);

  res.json({ summary, upcomingDeadlines, upcomingPlannedApplications, upcomingInterviews, recentlyUpdated });
}
