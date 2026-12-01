-- Keepsakes that have appeared in the character's room, and the traits they have become.
ALTER TABLE sim_states ADD COLUMN keepsakes jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE sim_states ADD COLUMN mind jsonb;
