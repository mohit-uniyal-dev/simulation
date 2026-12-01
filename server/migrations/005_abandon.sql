-- A life the player ended early is kept with its own status, detached from the user.
ALTER TABLE characters DROP CONSTRAINT characters_status_check;
ALTER TABLE characters ADD CONSTRAINT characters_status_check CHECK (status IN ('draft', 'active', 'paused', 'deceased', 'abandoned'));
