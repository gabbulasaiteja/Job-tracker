import { Router } from "express";
import { pool } from "../db/pool.js";

const router = Router();

const VALID_STATUSES = new Set(["pending", "completed", "dismissed"]);

interface PgError extends Error {
  code?: string;
}

function isPgError(err: unknown): err is PgError {
  return err instanceof Error && typeof (err as PgError).code === "string";
}

function parseId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// GET /api/reminders — list reminders with company and role info
router.get("/", async (req, res) => {
  try {
    const status = typeof req.query.status === "string" ? req.query.status.trim() : null;
    const dueOnly = req.query.due === "true";

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (status && VALID_STATUSES.has(status)) {
      params.push(status);
      conditions.push(`r.status = $${params.length}`);
    }
    if (dueOnly) {
      conditions.push("r.remind_at <= NOW()");
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const result = await pool.query(
      `SELECT
         r.*,
         a.job_title,
         c.name AS company_name,
         act.title AS activity_title
       FROM reminders r
       INNER JOIN applications a ON a.id = r.application_id
       INNER JOIN companies c ON c.id = a.company_id
       LEFT JOIN activities act ON act.id = r.activity_id
       ${whereClause}
       ORDER BY r.remind_at ASC, r.id ASC`,
      params
    );

    res.json(result.rows);
  } catch (err) {
    console.error("Failed to list reminders:", err);
    res.status(500).json({ error: "Failed to load reminders." });
  }
});

// POST /api/reminders — create a reminder
router.post("/", async (req, res) => {
  const body = req.body as Record<string, unknown> | undefined;
  if (!body || typeof body !== "object") {
    res.status(400).json({ error: "Request body must be a JSON object." });
    return;
  }

  const applicationId = Number(body.application_id);
  if (!Number.isInteger(applicationId) || applicationId <= 0) {
    res.status(400).json({ error: "Valid application_id is required." });
    return;
  }

  let activityId: number | null = null;
  if (body.activity_id !== undefined && body.activity_id !== null && body.activity_id !== "") {
    const parsedAct = Number(body.activity_id);
    if (!Number.isInteger(parsedAct) || parsedAct <= 0) {
      res.status(400).json({ error: "Invalid activity_id." });
      return;
    }
    activityId = parsedAct;
  }

  if (typeof body.title !== "string" || body.title.trim().length === 0) {
    res.status(400).json({ error: "Reminder title is required." });
    return;
  }

  if (typeof body.remind_at !== "string" || body.remind_at.trim().length === 0) {
    res.status(400).json({ error: "remind_at date/time is required." });
    return;
  }

  try {
    const insertRes = await pool.query(
      `INSERT INTO reminders (application_id, activity_id, title, remind_at)
       VALUES ($1, $2, $3, $4::timestamptz)
       RETURNING id`,
      [applicationId, activityId, body.title.trim(), body.remind_at.trim()]
    );

    const created = await pool.query(
      `SELECT r.*, a.job_title, c.name AS company_name, act.title AS activity_title
       FROM reminders r
       INNER JOIN applications a ON a.id = r.application_id
       INNER JOIN companies c ON c.id = a.company_id
       LEFT JOIN activities act ON act.id = r.activity_id
       WHERE r.id = $1`,
      [insertRes.rows[0].id]
    );

    res.status(201).json(created.rows[0]);
  } catch (err) {
    if (isPgError(err) && err.code === "23503") {
      res.status(400).json({ error: "Referenced application or activity does not exist." });
      return;
    }
    console.error("Failed to create reminder:", err);
    res.status(500).json({ error: "Failed to create reminder." });
  }
});

// PATCH /api/reminders/:id — mark completed, dismissed, or pending
router.patch("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Invalid reminder ID." });
    return;
  }

  const body = req.body as Record<string, unknown> | undefined;
  const status = body && typeof body.status === "string" ? body.status.trim() : "";
  if (!VALID_STATUSES.has(status)) {
    res.status(400).json({ error: "Status must be pending, completed, or dismissed." });
    return;
  }

  try {
    const result = await pool.query(
      `UPDATE reminders
       SET status = $1,
           completed_at = CASE WHEN $1 = 'completed' THEN NOW() ELSE NULL END
       WHERE id = $2
       RETURNING *`,
      [status, id]
    );

    if (result.rowCount === 0) {
      res.status(404).json({ error: "Reminder not found." });
      return;
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error("Failed to update reminder:", err);
    res.status(500).json({ error: "Failed to update reminder." });
  }
});

// DELETE /api/reminders/:id
router.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Invalid reminder ID." });
    return;
  }

  try {
    const result = await pool.query("DELETE FROM reminders WHERE id = $1 RETURNING id", [id]);
    if (result.rowCount === 0) {
      res.status(404).json({ error: "Reminder not found." });
      return;
    }
    res.status(204).send();
  } catch (err) {
    console.error("Failed to delete reminder:", err);
    res.status(500).json({ error: "Failed to delete reminder." });
  }
});

export default router;
