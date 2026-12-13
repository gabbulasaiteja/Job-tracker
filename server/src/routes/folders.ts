import { Router } from "express";
import { pool } from "../db/pool.js";

const router = Router();

const VALID_TONES = new Set(["yellow", "grey", "blue", "green", "orange", "lavender"]);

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

function validateFolderInput(body: unknown):
  | {
      valid: true;
      data: {
        name: string;
        parent_folder_id: number | null;
        description: string | null;
        tone: string;
      };
    }
  | { valid: false; error: string } {
  if (!body || typeof body !== "object") {
    return { valid: false, error: "Request body must be a JSON object." };
  }

  const record = body as Record<string, unknown>;
  if (typeof record.name !== "string" || record.name.trim().length === 0) {
    return { valid: false, error: "Folder name is required." };
  }

  let parentFolderId: number | null = null;
  if (record.parent_folder_id !== undefined && record.parent_folder_id !== null && record.parent_folder_id !== "") {
    const parsedParent = Number(record.parent_folder_id);
    if (!Number.isInteger(parsedParent) || parsedParent <= 0) {
      return { valid: false, error: "Invalid parent folder ID." };
    }
    parentFolderId = parsedParent;
  }

  const tone = typeof record.tone === "string" && record.tone.trim() ? record.tone.trim() : "yellow";
  if (!VALID_TONES.has(tone)) {
    return { valid: false, error: "Invalid folder tone." };
  }

  return {
    valid: true,
    data: {
      name: record.name.trim(),
      parent_folder_id: parentFolderId,
      description: normalizeOptionalText(record.description),
      tone,
    },
  };
}

// GET /api/folders — list all folders with recursive path, subfolder count, and application count
router.get("/", async (_req, res) => {
  try {
    const result = await pool.query(`
      WITH RECURSIVE folder_tree AS (
        SELECT
          id,
          name,
          parent_folder_id,
          description,
          tone,
          created_at,
          updated_at,
          name AS path,
          0 AS depth
        FROM folders
        WHERE parent_folder_id IS NULL
        UNION ALL
        SELECT
          f.id,
          f.name,
          f.parent_folder_id,
          f.description,
          f.tone,
          f.created_at,
          f.updated_at,
          ft.path || ' / ' || f.name AS path,
          ft.depth + 1 AS depth
        FROM folders f
        INNER JOIN folder_tree ft ON f.parent_folder_id = ft.id
      )
      SELECT
        ft.*,
        (SELECT COUNT(*)::int FROM folders sub WHERE sub.parent_folder_id = ft.id) AS subfolder_count,
        (SELECT COUNT(*)::int FROM applications a WHERE a.folder_id = ft.id) AS application_count
      FROM folder_tree ft
      ORDER BY ft.depth ASC, LOWER(ft.path) ASC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error("Failed to list folders:", err);
    res.status(500).json({ error: "Failed to load folders." });
  }
});

// GET /api/folders/:id — folder details, breadcrumb ancestors, direct subfolders, and applications
router.get("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Invalid folder ID." });
    return;
  }

  try {
    const folderRes = await pool.query(
      `SELECT id, name, parent_folder_id, description, tone, created_at, updated_at
       FROM folders
       WHERE id = $1`,
      [id]
    );

    if (folderRes.rowCount === 0) {
      res.status(404).json({ error: "Folder not found." });
      return;
    }

    const ancestorsRes = await pool.query(
      `WITH RECURSIVE ancestors AS (
         SELECT id, name, parent_folder_id, 0 AS level
         FROM folders
         WHERE id = $1
         UNION ALL
         SELECT f.id, f.name, f.parent_folder_id, a.level + 1
         FROM folders f
         INNER JOIN ancestors a ON f.id = a.parent_folder_id
       )
       SELECT id, name, parent_folder_id
       FROM ancestors
       ORDER BY level DESC`,
      [id]
    );

    const subfoldersRes = await pool.query(
      `SELECT
         f.id,
         f.name,
         f.parent_folder_id,
         f.description,
         f.tone,
         f.created_at,
         f.updated_at,
         (SELECT COUNT(*)::int FROM folders sub WHERE sub.parent_folder_id = f.id) AS subfolder_count,
         (SELECT COUNT(*)::int FROM applications a WHERE a.folder_id = f.id) AS application_count
       FROM folders f
       WHERE f.parent_folder_id = $1
       ORDER BY LOWER(f.name) ASC`,
      [id]
    );

    const appsRes = await pool.query(
      `SELECT
         a.id,
         a.job_title,
         a.application_type,
         a.current_status,
         a.applied_date,
         a.expected_response_date,
         a.job_url,
         c.id AS company_id,
         c.name AS company_name
       FROM applications a
       INNER JOIN companies c ON c.id = a.company_id
       WHERE a.folder_id = $1
       ORDER BY a.applied_date DESC, a.id DESC`,
      [id]
    );

    res.json({
      folder: folderRes.rows[0],
      ancestors: ancestorsRes.rows,
      subfolders: subfoldersRes.rows,
      applications: appsRes.rows,
    });
  } catch (err) {
    console.error("Failed to fetch folder detail:", err);
    res.status(500).json({ error: "Failed to load folder details." });
  }
});

// POST /api/folders — create a folder (root or nested)
router.post("/", async (req, res) => {
  const parsed = validateFolderInput(req.body);
  if (!parsed.valid) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  const { name, parent_folder_id, description, tone } = parsed.data;
  try {
    const result = await pool.query(
      `INSERT INTO folders (name, parent_folder_id, description, tone)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, parent_folder_id, description, tone, created_at, updated_at,
                 0::int AS subfolder_count, 0::int AS application_count`,
      [name, parent_folder_id, description, tone]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (isPgError(err)) {
      if (err.code === "23505") {
        res.status(409).json({ error: `A folder named "${name}" already exists in this location.` });
        return;
      }
      if (err.code === "23503") {
        res.status(400).json({ error: "Selected parent folder does not exist." });
        return;
      }
    }
    console.error("Failed to create folder:", err);
    res.status(500).json({ error: "Failed to create folder." });
  }
});

// PATCH /api/folders/:id — rename, update metadata, or move under another parent folder
router.patch("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Invalid folder ID." });
    return;
  }

  const parsed = validateFolderInput(req.body);
  if (!parsed.valid) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  const { name, parent_folder_id, description, tone } = parsed.data;
  try {
    const result = await pool.query(
      `UPDATE folders
       SET name = $1, parent_folder_id = $2, description = $3, tone = $4, updated_at = NOW()
       WHERE id = $5
       RETURNING id, name, parent_folder_id, description, tone, created_at, updated_at`,
      [name, parent_folder_id, description, tone, id]
    );

    if (result.rowCount === 0) {
      res.status(404).json({ error: "Folder not found." });
      return;
    }

    res.json(result.rows[0]);
  } catch (err) {
    if (isPgError(err)) {
      if (err.code === "23514" || err.code === "P0001") {
        res.status(400).json({ error: err.message });
        return;
      }
      if (err.code === "23505") {
        res.status(409).json({ error: `A folder named "${name}" already exists in the target location.` });
        return;
      }
      if (err.code === "23503") {
        res.status(400).json({ error: "Selected parent folder does not exist." });
        return;
      }
    }
    console.error("Failed to update folder:", err);
    res.status(500).json({ error: "Failed to update folder." });
  }
});

// DELETE /api/folders/:id — delete folder (blocked if it has subfolders or applications)
router.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Invalid folder ID." });
    return;
  }

  try {
    const result = await pool.query(
      "DELETE FROM folders WHERE id = $1 RETURNING id",
      [id]
    );

    if (result.rowCount === 0) {
      res.status(404).json({ error: "Folder not found." });
      return;
    }

    res.status(204).send();
  } catch (err) {
    if (isPgError(err) && err.code === "23503") {
      res.status(409).json({
        error: "Cannot delete this folder because it still contains subfolders or applications.",
      });
      return;
    }
    console.error("Failed to delete folder:", err);
    res.status(500).json({ error: "Failed to delete folder." });
  }
});

export default router;
