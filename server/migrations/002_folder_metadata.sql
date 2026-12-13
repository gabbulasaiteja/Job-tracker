-- 002_folder_metadata.sql
-- Add optional description and visual colour tone to folders

ALTER TABLE folders
    ADD COLUMN description TEXT,
    ADD COLUMN tone TEXT NOT NULL DEFAULT 'yellow'
        CHECK (tone IN ('yellow', 'grey', 'blue', 'green', 'orange', 'lavender'));
