import { Router } from "express";
import { pool } from "../db/pool.js";

const router = Router();

// GET /api/dashboard — aggregated counts, upcoming activities, due reminders, and needs-attention apps
router.get("/", async (_req, res) => {
  try {
    const [
      countsRes,
      upcomingRes,
      dueRemindersRes,
      needsAttentionRes,
      recentRes,
    ] = await Promise.all([
      pool.query(`
        SELECT current_status, COUNT(*)::int AS count
        FROM applications
        GROUP BY current_status
      `),
      pool.query(`
        SELECT
          act.id,
          act.application_id,
          act.activity_type,
          act.title,
          act.scheduled_at,
          a.job_title,
          c.name AS company_name
        FROM activities act
        INNER JOIN applications a ON a.id = act.application_id
        INNER JOIN companies c ON c.id = a.company_id
        WHERE act.is_completed = FALSE
          AND act.scheduled_at >= NOW() - INTERVAL '1 day'
        ORDER BY act.scheduled_at ASC
        LIMIT 8
      `),
      pool.query(`
        SELECT
          r.id,
          r.application_id,
          r.activity_id,
          r.title,
          r.remind_at,
          r.status,
          a.job_title,
          c.name AS company_name
        FROM reminders r
        INNER JOIN applications a ON a.id = r.application_id
        INNER JOIN companies c ON c.id = a.company_id
        WHERE r.status = 'pending'
          AND r.remind_at <= NOW()
        ORDER BY r.remind_at ASC
      `),
      pool.query(`
        SELECT
          a.id,
          a.job_title,
          a.current_status,
          a.expected_response_date,
          c.name AS company_name
        FROM applications a
        INNER JOIN companies c ON c.id = a.company_id
        WHERE a.expected_response_date < CURRENT_DATE
          AND a.current_status IN ('applied', 'assessment', 'interview', 'on_hold')
        ORDER BY a.expected_response_date ASC
        LIMIT 8
      `),
      pool.query(`
        SELECT
          a.id,
          a.job_title,
          a.current_status,
          a.applied_date,
          a.updated_at,
          c.name AS company_name,
          f.name AS folder_name
        FROM applications a
        INNER JOIN companies c ON c.id = a.company_id
        LEFT JOIN folders f ON f.id = a.folder_id
        ORDER BY a.updated_at DESC
        LIMIT 5
      `),
    ]);

    const statusCounts: Record<string, number> = {
      saved: 0,
      applied: 0,
      assessment: 0,
      interview: 0,
      offer: 0,
      rejected: 0,
      withdrawn: 0,
      on_hold: 0,
    };

    let totalApplications = 0;
    for (const row of countsRes.rows) {
      const status = row.current_status as string;
      const count = row.count as number;
      statusCounts[status] = count;
      totalApplications += count;
    }

    res.json({
      total_applications: totalApplications,
      status_counts: statusCounts,
      upcoming_activities: upcomingRes.rows,
      due_reminders: dueRemindersRes.rows,
      needs_attention: needsAttentionRes.rows,
      recent_applications: recentRes.rows,
    });
  } catch (err) {
    console.error("Failed to load dashboard:", err);
    res.status(500).json({ error: "Failed to load dashboard data." });
  }
});

export default router;
