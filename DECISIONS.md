# Technical Decisions

## ADR-001: React (Vite) + Express + `pg` instead of Next.js & Prisma
- **Date:** 2026-12-13
- **Decision:** Use React (Vite) for the frontend and a lightweight Node.js + Express API with `pg` (node-postgres) and raw SQL migrations for PostgreSQL access. Remove Next.js and Prisma.
- **Reason:** Keeps the stack focused on React and direct PostgreSQL/SQL learning without ORM abstraction.
- **Impact:** All queries, transactions, constraints, and recursive CTEs are written explicitly in SQL via `pg`, giving full visibility into relational database behavior.

## ADR-002: Phase 1 Schema Decisions
- **Date:** 2026-12-13
- **Decisions:**
  1. Omit `users` table in v1 (single-user local prototype).
  2. Use `interview_details` and `assessment_details` as subtype tables (`activity_id` PK + FK to `activities`) for generalization/specialization.
  3. Store `notes` as a text column on `applications` (and `result_notes` on `activities`) rather than a separate `notes` table in v1.
  4. Use `ON DELETE RESTRICT` on `folders.parent_folder_id` and `applications.folder_id` so folders containing subfolders or applications cannot be accidentally deleted.

## ADR-003: Phase 6 Index & Query Performance Review
- **Date:** 2026-12-13
- **Reviewed Indexes:**
  - `uq_companies_lower_name` (`LOWER(TRIM(name))`): Prevents case/whitespace duplicate companies and speeds up name lookups.
  - `idx_folders_parent_id` + partial unique indexes (`uq_folders_parent_name`, `uq_folders_root_name`): Supports fast `WITH RECURSIVE` hierarchy traversal and sibling uniqueness.
  - `idx_applications_company_id`, `idx_applications_folder_id`, `idx_applications_status`, `idx_applications_applied_date`, `idx_applications_updated_at`: Cover dashboard `GROUP BY current_status`, folder detail joins, and `/api/applications` filtering/sorting.
  - Partial indexes `idx_activities_upcoming` (`WHERE is_completed = FALSE`) and `idx_reminders_pending_due` (`WHERE status = 'pending'`): Keep dashboard upcoming/due queries small and fast as historical completed records grow.

## ADR-004: Direct Supabase JS Client for Cloudflare Static Deployment
- **Date:** 2026-12-13
- **Decision:** Connect `client/` directly to Supabase PostgreSQL via `@supabase/supabase-js` (`VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`), and add `wrangler.jsonc` pointing to `client/dist`.
- **Reason:** Allows the Vite + React app deployed on Cloudflare Workers Static Assets to persist and query PostgreSQL data directly without hosting a separate Express server.
