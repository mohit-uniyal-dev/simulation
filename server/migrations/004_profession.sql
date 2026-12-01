-- Starter professions. Lives that already exist were all written as the designer arc.
ALTER TABLE characters ADD COLUMN profession text NOT NULL DEFAULT 'designer';
