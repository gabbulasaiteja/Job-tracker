import { Router } from "express";
import { pool } from "../db/pool.js";

const router = Router();

const VALID_TYPES = new Set(["internship", "full_time", "part_time", "contract", "other"]);
const VALID_STATUSES = new Set([
  "saved",
  "applied",
  "assessment",
  "interview",
  "offer",
  "rejected",
  "withdrawn",
  "on_hold",
]);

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

function normalizeOptionalText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseOptionalId(value: unknown): { valid: true; id: number | null } | { valid: false } {
  if (value === undefined || value === null || value === "") {
    return { valid: true, id: null };
  }
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    return { valid: false };
  }
  return { valid: true, id: num };
}

function validateApplicationBody(body: unknown) {
  if (!body || typeof body !== "object") {
    return { valid: false as const, error: "Request body must be a JSON object." };
  }

  const record = body as Record<string, unknown>;

  const companyId = Number(record.company_id);
  if (!Number.isInteger(companyId) || companyId <= 0) {
    return { valid: false as const, error: "A valid company is required." };
  }

  const parsedFolder = parseOptionalId(record.folder_id);
  if (!parsedFolder.valid) {
    return { valid: false as const, error: "Invalid folder ID." };
  }

  if (typeof record.job_title !== "string" || record.job_title.trim().length === 0) {
    return { valid: false as const, error: "Job title / role is required." };
  }

  const applicationType =
    typeof record.application_type === "string" && record.application_type.trim()
      ? record.application_type.trim()
      : "full_time";
  if (!VALID_TYPES.has(applicationType)) {
    return { valid: false as const, error: "Invalid application type." };
  }

  const currentStatus =
    typeof record.current_status === "string" && record.current_status.trim()
      ? record.current_status.trim()
      : "applied";
  if (!VALID_STATUSES.has(currentStatus)) {
    return { valid: false as const, error: "Invalid application status." };
  }

  const appliedDate = normalizeOptionalText(record.applied_date);
  const expectedResponseDate = normalizeOptionalText(record.expected_response_date);
  const actualResponseDate = normalizeOptionalText(record.actual_response_date);

  return {
    valid: true as const,
    data: {
      company_id: companyId,
      folder_id: parsedFolder.id,
      job_title: record.job_title.trim(),
      job_url: normalizeOptionalText(record.job_url),
      application_type: applicationType,
      current_status: currentStatus,
      applied_date: appliedDate,
      expected_response_date: expectedResponseDate,
      actual_response_date: actualResponseDate,
      job_reference_id: normalizeOptionalText(record.job_reference_id),
      notes: normalizeOptionalText(record.notes),
      status_note: normalizeOptionalText(record.status_note),
    },
  };
}

// GET /api/applications — list applications with optional search, filters, and sorting
router.get("/", async (req, res) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const status = typeof req.query.status === "string" ? req.query.status.trim() : "";
    const appType =
      typeof req.query.application_type === "string"
        ? req.query.application_type.trim()
        : "";
    const folderIdRaw =
      typeof req.query.folder_id === "string" ? req.query.folder_id.trim() : "";
    const sortKey = typeof req.query.sort === "string" ? req.query.sort.trim() : "applied_date";

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (q) {
      params.push(`%${q}%`);
      conditions.push(`(c.name ILIKE $${params.length} OR a.job_title ILIKE $${params.length})`);
    }

    if (status && VALID_STATUSES.has(status)) {
      params.push(status);
      conditions.push(`a.current_status = $${params.length}`);
    }

    if (appType && VALID_TYPES.has(appType)) {
      params.push(appType);
      conditions.push(`a.application_type = $${params.length}`);
    }

    if (folderIdRaw === "none") {
      conditions.push("a.folder_id IS NULL");
    } else if (folderIdRaw) {
      const folderId = Number(folderIdRaw);
      if (Number.isInteger(folderId) && folderId > 0) {
        params.push(folderId);
        conditions.push(`a.folder_id = $${params.length}`);
      }
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    let orderBy = "a.applied_date DESC, a.id DESC";
    if (sortKey === "updated_at") {
      orderBy = "a.updated_at DESC, a.id DESC";
    } else if (sortKey === "expected_response_date") {
      orderBy = "a.expected_response_date ASC NULLS LAST, a.id DESC";
    }

    const result = await pool.query(
      `SELECT
         a.id,
         a.company_id,
         c.name AS company_name,
         a.folder_id,
         f.name AS folder_name,
         a.job_title,
         a.job_url,
         a.application_type,
         a.current_status,
         a.applied_date,
         a.expected_response_date,
         a.actual_response_date,
         a.job_reference_id,
         a.notes,
         a.created_at,
         a.updated_at
       FROM applications a
       INNER JOIN companies c ON c.id = a.company_id
       LEFT JOIN folders f ON f.id = a.folder_id
       ${whereClause}
       ORDER BY ${orderBy}`,
      params
    );
    res.json(result.rows);
  } catch (err) {
    console.error("Failed to list applications:", err);
    res.status(500).json({ error: "Failed to load applications." });
  }
});

// GET /api/applications/:id — single application detail + status history
router.get("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Invalid application ID." });
    return;
  }

  try {
    const appRes = await pool.query(
      `SELECT
         a.*,
         c.name AS company_name,
         c.website AS company_website,
         c.industry AS company_industry,
         f.name AS folder_name
       FROM applications a
       INNER JOIN companies c ON c.id = a.company_id
       LEFT JOIN folders f ON f.id = a.folder_id
       WHERE a.id = $1`,
      [id]
    );

    if (appRes.rowCount === 0) {
      res.status(404).json({ error: "Application not found." });
      return;
    }

    const historyRes = await pool.query(
      `SELECT id, old_status, new_status, changed_at, note
       FROM status_history
       WHERE application_id = $1
       ORDER BY changed_at DESC, id DESC`,
      [id]
    );

    const activitiesRes = await pool.query(
      `SELECT
         act.*,
         id_det.interviewer_name,
         id_det.round_number,
         id_det.meeting_link,
         ad_det.platform,
         ad_det.duration_minutes,
         ad_det.instructions_link
       FROM activities act
       LEFT JOIN interview_details id_det ON id_det.activity_id = act.id
       LEFT JOIN assessment_details ad_det ON ad_det.activity_id = act.id
       WHERE act.application_id = $1
       ORDER BY act.scheduled_at ASC, act.id ASC`,
      [id]
    );

    res.json({
      application: appRes.rows[0],
      status_history: historyRes.rows,
      activities: activitiesRes.rows,
    });
  } catch (err) {
    console.error("Failed to fetch application detail:", err);
    res.status(500).json({ error: "Failed to load application details." });
  }
});

// POST /api/applications — create application + initial status_history in one transaction
router.post("/", async (req, res) => {
  const parsed = validateApplicationBody(req.body);
  if (!parsed.valid) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  const d = parsed.data;
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const insertRes = await client.query(
      `INSERT INTO applications (
         company_id, folder_id, job_title, job_url, application_type,
         current_status, applied_date, expected_response_date,
         actual_response_date, job_reference_id, notes
       )
       VALUES (
         $1, $2, $3, $4, $5,
         $6, COALESCE($7::date, CURRENT_DATE), $8::date,
         $9::date, $10, $11
       )
       RETURNING *`,
      [
        d.company_id,
        d.folder_id,
        d.job_title,
        d.job_url,
        d.application_type,
        d.current_status,
        d.applied_date,
        d.expected_response_date,
        d.actual_response_date,
        d.job_reference_id,
        d.notes,
      ]
    );

    const created = insertRes.rows[0];

    await client.query(
      `INSERT INTO status_history (application_id, old_status, new_status, note)
       VALUES ($1, NULL, $2, $3)`,
      [created.id, created.current_status, d.status_note ?? "Initial application recorded"]
    );

    await client.query("COMMIT");

    const enrichedRes = await pool.query(
      `SELECT a.*, c.name AS company_name, f.name AS folder_name
       FROM applications a
       INNER JOIN companies c ON c.id = a.company_id
       LEFT JOIN folders f ON f.id = a.folder_id
       WHERE a.id = $1`,
      [created.id]
    );

    res.status(201).json(enrichedRes.rows[0]);
  } catch (err) {
    await client.query("ROLLBACK");
    if (isPgError(err) && err.code === "23503") {
      res.status(400).json({ error: "Selected company or folder does not exist." });
      return;
    }
    console.error("Failed to create application:", err);
    res.status(500).json({ error: "Failed to create application." });
  } finally {
    client.release();
  }
});

// PATCH /api/applications/:id — update fields (and record status_history transactionally if status changed)
router.patch("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Invalid application ID." });
    return;
  }

  const parsed = validateApplicationBody(req.body);
  if (!parsed.valid) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  const d = parsed.data;
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const existingRes = await client.query(
      "SELECT current_status FROM applications WHERE id = $1 FOR UPDATE",
      [id]
    );

    if (existingRes.rowCount === 0) {
      await client.query("ROLLBACK");
      res.status(404).json({ error: "Application not found." });
      return;
    }

    const oldStatus = existingRes.rows[0].current_status as string;

    await client.query(
      `UPDATE applications
       SET company_id = $1,
           folder_id = $2,
           job_title = $3,
           job_url = $4,
           application_type = $5,
           current_status = $6,
           applied_date = COALESCE($7::date, applied_date),
           expected_response_date = $8::date,
           actual_response_date = $9::date,
           job_reference_id = $10,
           notes = $11,
           updated_at = NOW()
       WHERE id = $12`,
      [
        d.company_id,
        d.folder_id,
        d.job_title,
        d.job_url,
        d.application_type,
        d.current_status,
        d.applied_date,
        d.expected_response_date,
        d.actual_response_date,
        d.job_reference_id,
        d.notes,
        id,
      ]
    );

    if (oldStatus !== d.current_status) {
      await client.query(
        `INSERT INTO status_history (application_id, old_status, new_status, note)
         VALUES ($1, $2, $3, $4)`,
        [id, oldStatus, d.current_status, d.status_note ?? null]
      );
    }

    await client.query("COMMIT");

    const enrichedRes = await pool.query(
      `SELECT a.*, c.name AS company_name, f.name AS folder_name
       FROM applications a
       INNER JOIN companies c ON c.id = a.company_id
       LEFT JOIN folders f ON f.id = a.folder_id
       WHERE a.id = $1`,
      [id]
    );

    res.json(enrichedRes.rows[0]);
  } catch (err) {
    await client.query("ROLLBACK");
    if (isPgError(err) && err.code === "23503") {
      res.status(400).json({ error: "Selected company or folder does not exist." });
      return;
    }
    console.error("Failed to update application:", err);
    res.status(500).json({ error: "Failed to update application." });
  } finally {
    client.release();
  }
});

// POST /api/applications/:id/status — transactional status update + history entry
router.post("/:id/status", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Invalid application ID." });
    return;
  }

  const body = req.body as Record<string, unknown> | undefined;
  const newStatus =
    body && typeof body.new_status === "string" ? body.new_status.trim() : "";
  if (!VALID_STATUSES.has(newStatus)) {
    res.status(400).json({ error: "Invalid new_status." });
    return;
  }

  const note = body ? normalizeOptionalText(body.note) : null;
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const existingRes = await client.query(
      "SELECT current_status FROM applications WHERE id = $1 FOR UPDATE",
      [id]
    );

    if (existingRes.rowCount === 0) {
      await client.query("ROLLBACK");
      res.status(404).json({ error: "Application not found." });
      return;
    }

    const oldStatus = existingRes.rows[0].current_status as string;
    if (oldStatus === newStatus) {
      await client.query("ROLLBACK");
      res.status(400).json({ error: `Application is already in "${newStatus}" status.` });
      return;
    }

    await client.query(
      `UPDATE applications
       SET current_status = $1, updated_at = NOW()
       WHERE id = $2`,
      [newStatus, id]
    );

    const histRes = await client.query(
      `INSERT INTO status_history (application_id, old_status, new_status, note)
       VALUES ($1, $2, $3, $4)
       RETURNING id, old_status, new_status, changed_at, note`,
      [id, oldStatus, newStatus, note]
    );

    await client.query("COMMIT");

    res.status(201).json({
      current_status: newStatus,
      history_entry: histRes.rows[0],
    });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Failed to update status:", err);
    res.status(500).json({ error: "Failed to update application status." });
  } finally {
    client.release();
  }
});

// DELETE /api/applications/:id — delete an application
router.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Invalid application ID." });
    return;
  }

  try {
    const result = await pool.query(
      "DELETE FROM applications WHERE id = $1 RETURNING id",
      [id]
    );

    if (result.rowCount === 0) {
      res.status(404).json({ error: "Application not found." });
      return;
    }

    res.status(204).send();
  } catch (err) {
    console.error("Failed to delete application:", err);
    res.status(500).json({ error: "Failed to delete application." });
  }
});

export default router;
