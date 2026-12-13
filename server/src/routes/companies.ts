import { Router } from "express";
import { pool } from "../db/pool.js";

const router = Router();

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

function validateCompanyInput(body: unknown): {
  valid: true;
  data: { name: string; website: string | null; industry: string | null; notes: string | null };
} | {
  valid: false;
  error: string;
} {
  if (!body || typeof body !== "object") {
    return { valid: false, error: "Request body must be a JSON object." };
  }

  const record = body as Record<string, unknown>;
  if (typeof record.name !== "string" || record.name.trim().length === 0) {
    return { valid: false, error: "Company name is required." };
  }

  return {
    valid: true,
    data: {
      name: record.name.trim(),
      website: normalizeOptionalText(record.website),
      industry: normalizeOptionalText(record.industry),
      notes: normalizeOptionalText(record.notes),
    },
  };
}

// GET /api/companies — list all companies with application counts
router.get("/", async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        c.id,
        c.name,
        c.website,
        c.industry,
        c.notes,
        c.created_at,
        c.updated_at,
        COUNT(a.id)::int AS application_count
      FROM companies c
      LEFT JOIN applications a ON a.company_id = c.id
      GROUP BY c.id
      ORDER BY LOWER(c.name) ASC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error("Failed to list companies:", err);
    res.status(500).json({ error: "Failed to load companies." });
  }
});

// POST /api/companies — create a new company
router.post("/", async (req, res) => {
  const parsed = validateCompanyInput(req.body);
  if (!parsed.valid) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  const { name, website, industry, notes } = parsed.data;
  try {
    const result = await pool.query(
      `INSERT INTO companies (name, website, industry, notes)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, website, industry, notes, created_at, updated_at, 0::int AS application_count`,
      [name, website, industry, notes]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (isPgError(err) && err.code === "23505") {
      res.status(409).json({ error: `A company named "${name}" already exists.` });
      return;
    }
    console.error("Failed to create company:", err);
    res.status(500).json({ error: "Failed to create company." });
  }
});

// PATCH /api/companies/:id — update an existing company
router.patch("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Invalid company ID." });
    return;
  }

  const parsed = validateCompanyInput(req.body);
  if (!parsed.valid) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  const { name, website, industry, notes } = parsed.data;
  try {
    const result = await pool.query(
      `UPDATE companies
       SET name = $1, website = $2, industry = $3, notes = $4, updated_at = NOW()
       WHERE id = $5
       RETURNING id, name, website, industry, notes, created_at, updated_at`,
      [name, website, industry, notes, id]
    );

    if (result.rowCount === 0) {
      res.status(404).json({ error: "Company not found." });
      return;
    }

    const countRes = await pool.query(
      "SELECT COUNT(*)::int AS application_count FROM applications WHERE company_id = $1",
      [id]
    );

    res.json({
      ...result.rows[0],
      application_count: countRes.rows[0].application_count,
    });
  } catch (err) {
    if (isPgError(err) && err.code === "23505") {
      res.status(409).json({ error: `A company named "${name}" already exists.` });
      return;
    }
    console.error("Failed to update company:", err);
    res.status(500).json({ error: "Failed to update company." });
  }
});

// DELETE /api/companies/:id — delete a company (blocked if applications exist)
router.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Invalid company ID." });
    return;
  }

  try {
    const result = await pool.query(
      "DELETE FROM companies WHERE id = $1 RETURNING id",
      [id]
    );

    if (result.rowCount === 0) {
      res.status(404).json({ error: "Company not found." });
      return;
    }

    res.status(204).send();
  } catch (err) {
    if (isPgError(err) && err.code === "23503") {
      res.status(409).json({
        error: "Cannot delete this company because it still has job applications.",
      });
      return;
    }
    console.error("Failed to delete company:", err);
    res.status(500).json({ error: "Failed to delete company." });
  }
});

export default router;
