-- Bonds are told as tiers on a small scale (see shared/bonds.ts): bring stored relationships onto it.
UPDATE npcs SET affinity = round(affinity * 0.25);

-- The character's one active Want and one active Fear.
ALTER TABLE sim_states ADD COLUMN aims jsonb;
