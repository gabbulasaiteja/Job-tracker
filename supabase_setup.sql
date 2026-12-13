-- supabase_setup.sql
-- Paste and run this once in Supabase -> SQL Editor

-- 1. Companies
CREATE TABLE IF NOT EXISTS companies (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name TEXT NOT NULL,
    website TEXT,
    industry TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_companies_lower_name ON companies (LOWER(TRIM(name)));

-- 2. Folders (self-referencing nested hierarchy + metadata)
CREATE TABLE IF NOT EXISTS folders (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name TEXT NOT NULL,
    parent_folder_id BIGINT REFERENCES folders(id) ON DELETE RESTRICT,
    description TEXT,
    tone TEXT NOT NULL DEFAULT 'yellow'
        CHECK (tone IN ('yellow', 'grey', 'blue', 'green', 'orange', 'lavender')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_folders_not_self_parent CHECK (parent_folder_id <> id)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_folders_parent_name
    ON folders (parent_folder_id, LOWER(TRIM(name)))
    WHERE parent_folder_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_folders_root_name
    ON folders (LOWER(TRIM(name)))
    WHERE parent_folder_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_folders_parent_id ON folders (parent_folder_id);

CREATE OR REPLACE FUNCTION prevent_folder_cycle()
RETURNS TRIGGER AS $$
DECLARE
    has_cycle BOOLEAN;
BEGIN
    IF NEW.parent_folder_id IS NULL THEN
        RETURN NEW;
    END IF;

    IF NEW.parent_folder_id = NEW.id THEN
        RAISE EXCEPTION 'A folder cannot be its own parent.';
    END IF;

    WITH RECURSIVE ancestors AS (
        SELECT id, parent_folder_id
        FROM folders
        WHERE id = NEW.parent_folder_id
        UNION ALL
        SELECT f.id, f.parent_folder_id
        FROM folders f
        INNER JOIN ancestors a ON f.id = a.parent_folder_id
    )
    SELECT EXISTS (SELECT 1 FROM ancestors WHERE id = NEW.id) INTO has_cycle;

    IF has_cycle THEN
        RAISE EXCEPTION 'Cannot move folder into itself or one of its descendants.';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_folders_prevent_cycle ON folders;
CREATE TRIGGER trg_folders_prevent_cycle
    BEFORE INSERT OR UPDATE OF parent_folder_id ON folders
    FOR EACH ROW
    EXECUTE FUNCTION prevent_folder_cycle();

-- 3. Applications
CREATE TABLE IF NOT EXISTS applications (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    company_id BIGINT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
    folder_id BIGINT REFERENCES folders(id) ON DELETE RESTRICT,
    job_title TEXT NOT NULL,
    job_url TEXT,
    application_type TEXT NOT NULL DEFAULT 'full_time'
        CHECK (application_type IN ('internship', 'full_time', 'part_time', 'contract', 'other')),
    current_status TEXT NOT NULL DEFAULT 'applied'
        CHECK (current_status IN ('saved', 'applied', 'assessment', 'interview', 'offer', 'rejected', 'withdrawn', 'on_hold')),
    applied_date DATE NOT NULL DEFAULT CURRENT_DATE,
    expected_response_date DATE,
    actual_response_date DATE,
    job_reference_id TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_applications_company_id ON applications (company_id);
CREATE INDEX IF NOT EXISTS idx_applications_folder_id ON applications (folder_id);
CREATE INDEX IF NOT EXISTS idx_applications_status ON applications (current_status);
CREATE INDEX IF NOT EXISTS idx_applications_applied_date ON applications (applied_date DESC);
CREATE INDEX IF NOT EXISTS idx_applications_updated_at ON applications (updated_at DESC);

-- 4. Status History
CREATE TABLE IF NOT EXISTS status_history (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    application_id BIGINT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    old_status TEXT
        CHECK (old_status IS NULL OR old_status IN ('saved', 'applied', 'assessment', 'interview', 'offer', 'rejected', 'withdrawn', 'on_hold')),
    new_status TEXT NOT NULL
        CHECK (new_status IN ('saved', 'applied', 'assessment', 'interview', 'offer', 'rejected', 'withdrawn', 'on_hold')),
    changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    note TEXT
);

CREATE INDEX IF NOT EXISTS idx_status_history_app_changed ON status_history (application_id, changed_at DESC);

-- 5. Activities
CREATE TABLE IF NOT EXISTS activities (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    application_id BIGINT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    activity_type TEXT NOT NULL
        CHECK (activity_type IN ('online_assessment', 'technical_interview', 'hr_interview', 'managerial_interview', 'follow_up', 'other')),
    title TEXT NOT NULL,
    description TEXT,
    scheduled_at TIMESTAMPTZ NOT NULL,
    is_completed BOOLEAN NOT NULL DEFAULT FALSE,
    completed_at TIMESTAMPTZ,
    result_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activities_app_scheduled ON activities (application_id, scheduled_at);
CREATE INDEX IF NOT EXISTS idx_activities_upcoming ON activities (scheduled_at) WHERE is_completed = FALSE;

-- 6. Interview Details
CREATE TABLE IF NOT EXISTS interview_details (
    activity_id BIGINT PRIMARY KEY REFERENCES activities(id) ON DELETE CASCADE,
    interviewer_name TEXT,
    round_number INTEGER CHECK (round_number IS NULL OR round_number > 0),
    meeting_link TEXT
);

-- 7. Assessment Details
CREATE TABLE IF NOT EXISTS assessment_details (
    activity_id BIGINT PRIMARY KEY REFERENCES activities(id) ON DELETE CASCADE,
    platform TEXT,
    duration_minutes INTEGER CHECK (duration_minutes IS NULL OR duration_minutes > 0),
    instructions_link TEXT
);

-- 8. Reminders
CREATE TABLE IF NOT EXISTS reminders (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    application_id BIGINT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    activity_id BIGINT REFERENCES activities(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    remind_at TIMESTAMPTZ NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'completed', 'dismissed')),
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reminders_pending_due ON reminders (remind_at) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_reminders_app_id ON reminders (application_id);

-- Grant permissions for Supabase anon/authenticated roles (single-user prototype without auth)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
