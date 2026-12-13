import { Router } from "express";
import { pool } from "../db/pool.js";

const router = Router();

const VALID_ACTIVITY_TYPES = new Set([
  "online_assessment",
  "technical_interview",
  "hr_interview",
  "managerial_interview",
  "follow_up",
  "other",
]);

const INTERVIEW_TYPES = new Set([
  "technical_interview",
  "hr_interview",
  "managerial_interview",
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

function parseOptionalPositiveInt(value: unknown): { valid: true; value: number | null } | { valid: false } {
  if (value === undefined || value === null || value === "") {
    return { valid: true, value: null };
  }
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    return { valid: false };
  }
  return { valid: true, value: num };
}

function validateActivityBody(body: unknown, requireAppId: boolean) {
  if (!body || typeof body !== "object") {
    return { valid: false as const, error: "Request body must be a JSON object." };
  }

  const record = body as Record<string, unknown>;

  let applicationId: number | null = null;
  if (requireAppId) {
    const parsedAppId = Number(record.application_id);
    if (!Number.isInteger(parsedAppId) || parsedAppId <= 0) {
      return { valid: false as const, error: "Valid application_id is required." };
    }
    applicationId = parsedAppId;
  }

  const activityType =
    typeof record.activity_type === "string" ? record.activity_type.trim() : "";
  if (!VALID_ACTIVITY_TYPES.has(activityType)) {
    return { valid: false as const, error: "Invalid activity_type." };
  }

  if (typeof record.title !== "string" || record.title.trim().length === 0) {
    return { valid: false as const, error: "Activity title is required." };
  }

  if (typeof record.scheduled_at !== "string" || record.scheduled_at.trim().length === 0) {
    return { valid: false as const, error: "Scheduled date/time is required." };
  }

  const roundParsed = parseOptionalPositiveInt(record.round_number);
  if (!roundParsed.valid) {
    return { valid: false as const, error: "round_number must be a positive integer." };
  }

  const durationParsed = parseOptionalPositiveInt(record.duration_minutes);
  if (!durationParsed.valid) {
    return { valid: false as const, error: "duration_minutes must be a positive integer." };
  }

  return {
    valid: true as const,
    data: {
      application_id: applicationId,
      activity_type: activityType,
      title: record.title.trim(),
      description: normalizeOptionalText(record.description),
      scheduled_at: record.scheduled_at.trim(),
      is_completed: Boolean(record.is_completed),
      result_notes: normalizeOptionalText(record.result_notes),
      // Interview subtype fields
      interviewer_name: normalizeOptionalText(record.interviewer_name),
      round_number: roundParsed.value,
      meeting_link: normalizeOptionalText(record.meeting_link),
      // Assessment subtype fields
      platform: normalizeOptionalText(record.platform),
      duration_minutes: durationParsed.value,
      instructions_link: normalizeOptionalText(record.instructions_link),
    },
  };
}

async function fetchEnrichedActivity(activityId: number) {
  const result = await pool.query(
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
     WHERE act.id = $1`,
    [activityId]
  );
  return result.rows[0] ?? null;
}

// POST /api/activities — create activity + optional subtype details in one transaction
router.post("/", async (req, res) => {
  const parsed = validateActivityBody(req.body, true);
  if (!parsed.valid) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  const d = parsed.data;
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const actRes = await client.query(
      `INSERT INTO activities (
         application_id, activity_type, title, description,
         scheduled_at, is_completed, completed_at, result_notes
       )
       VALUES (
         $1, $2, $3, $4,
         $5::timestamptz, $6, CASE WHEN $6 THEN NOW() ELSE NULL END, $7
       )
       RETURNING id`,
      [
        d.application_id,
        d.activity_type,
        d.title,
        d.description,
        d.scheduled_at,
        d.is_completed,
        d.result_notes,
      ]
    );

    const activityId = actRes.rows[0].id as number;

    if (
      INTERVIEW_TYPES.has(d.activity_type) &&
      (d.interviewer_name !== null || d.round_number !== null || d.meeting_link !== null)
    ) {
      await client.query(
        `INSERT INTO interview_details (activity_id, interviewer_name, round_number, meeting_link)
         VALUES ($1, $2, $3, $4)`,
        [activityId, d.interviewer_name, d.round_number, d.meeting_link]
      );
    }

    if (
      d.activity_type === "online_assessment" &&
      (d.platform !== null || d.duration_minutes !== null || d.instructions_link !== null)
    ) {
      await client.query(
        `INSERT INTO assessment_details (activity_id, platform, duration_minutes, instructions_link)
         VALUES ($1, $2, $3, $4)`,
        [activityId, d.platform, d.duration_minutes, d.instructions_link]
      );
    }

    await client.query("COMMIT");

    const enriched = await fetchEnrichedActivity(activityId);
    res.status(201).json(enriched);
  } catch (err) {
    await client.query("ROLLBACK");
    if (isPgError(err) && err.code === "23503") {
      res.status(400).json({ error: "Referenced application does not exist." });
      return;
    }
    console.error("Failed to create activity:", err);
    res.status(500).json({ error: "Failed to create activity." });
  } finally {
    client.release();
  }
});

// PATCH /api/activities/:id — toggle completion, update notes, or edit activity/subtypes
router.patch("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Invalid activity ID." });
    return;
  }

  const body = req.body as Record<string, unknown> | undefined;
  if (!body || typeof body !== "object") {
    res.status(400).json({ error: "Request body must be a JSON object." });
    return;
  }

  // Support lightweight completion toggle: { is_completed, result_notes }
  if (typeof body.is_completed === "boolean" && body.title === undefined) {
    const resultNotes = normalizeOptionalText(body.result_notes);
    try {
      const result = await pool.query(
        `UPDATE activities
         SET is_completed = $1,
             completed_at = CASE WHEN $1 THEN COALESCE(completed_at, NOW()) ELSE NULL END,
             result_notes = COALESCE($2, result_notes),
             updated_at = NOW()
         WHERE id = $3
         RETURNING id`,
        [body.is_completed, resultNotes, id]
      );

      if (result.rowCount === 0) {
        res.status(404).json({ error: "Activity not found." });
        return;
      }

      const enriched = await fetchEnrichedActivity(id);
      res.json(enriched);
      return;
    } catch (err) {
      console.error("Failed to update activity completion:", err);
      res.status(500).json({ error: "Failed to update activity." });
      return;
    }
  }

  const parsed = validateActivityBody(body, false);
  if (!parsed.valid) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  const d = parsed.data;
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const updRes = await client.query(
      `UPDATE activities
       SET activity_type = $1,
           title = $2,
           description = $3,
           scheduled_at = $4::timestamptz,
           is_completed = $5,
           completed_at = CASE WHEN $5 THEN COALESCE(completed_at, NOW()) ELSE NULL END,
           result_notes = $6,
           updated_at = NOW()
       WHERE id = $7
       RETURNING id`,
      [
        d.activity_type,
        d.title,
        d.description,
        d.scheduled_at,
        d.is_completed,
        d.result_notes,
        id,
      ]
    );

    if (updRes.rowCount === 0) {
      await client.query("ROLLBACK");
      res.status(404).json({ error: "Activity not found." });
      return;
    }

    if (INTERVIEW_TYPES.has(d.activity_type)) {
      await client.query("DELETE FROM assessment_details WHERE activity_id = $1", [id]);
      if (d.interviewer_name !== null || d.round_number !== null || d.meeting_link !== null) {
        await client.query(
          `INSERT INTO interview_details (activity_id, interviewer_name, round_number, meeting_link)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (activity_id) DO UPDATE SET
             interviewer_name = EXCLUDED.interviewer_name,
             round_number = EXCLUDED.round_number,
             meeting_link = EXCLUDED.meeting_link`,
          [id, d.interviewer_name, d.round_number, d.meeting_link]
        );
      } else {
        await client.query("DELETE FROM interview_details WHERE activity_id = $1", [id]);
      }
    } else if (d.activity_type === "online_assessment") {
      await client.query("DELETE FROM interview_details WHERE activity_id = $1", [id]);
      if (d.platform !== null || d.duration_minutes !== null || d.instructions_link !== null) {
        await client.query(
          `INSERT INTO assessment_details (activity_id, platform, duration_minutes, instructions_link)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (activity_id) DO UPDATE SET
             platform = EXCLUDED.platform,
             duration_minutes = EXCLUDED.duration_minutes,
             instructions_link = EXCLUDED.instructions_link`,
          [id, d.platform, d.duration_minutes, d.instructions_link]
        );
      } else {
        await client.query("DELETE FROM assessment_details WHERE activity_id = $1", [id]);
      }
    } else {
      await client.query("DELETE FROM interview_details WHERE activity_id = $1", [id]);
      await client.query("DELETE FROM assessment_details WHERE activity_id = $1", [id]);
    }

    await client.query("COMMIT");

    const enriched = await fetchEnrichedActivity(id);
    res.json(enriched);
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Failed to update activity:", err);
    res.status(500).json({ error: "Failed to update activity." });
  } finally {
    client.release();
  }
});

// DELETE /api/activities/:id — delete an activity
router.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Invalid activity ID." });
    return;
  }

  try {
    const result = await pool.query(
      "DELETE FROM activities WHERE id = $1 RETURNING id",
      [id]
    );
    if (result.rowCount === 0) {
      res.status(404).json({ error: "Activity not found." });
      return;
    }
    res.status(204).send();
  } catch (err) {
    console.error("Failed to delete activity:", err);
    res.status(500).json({ error: "Failed to delete activity." });
  }
});

export default router;
