-- Milestone 2: engine bookkeeping, recaps and LLM cost log.

ALTER TABLE events ADD COLUMN location text;
ALTER TABLE events ADD COLUMN with_npc_ids jsonb NOT NULL DEFAULT '[]'::jsonb;
-- false for events scheduled by a day plan whose stat changes the engine has not applied yet.
ALTER TABLE events ADD COLUMN applied boolean NOT NULL DEFAULT true;
CREATE INDEX events_unapplied_idx ON events (character_id) WHERE applied = false;

CREATE TABLE recaps (
  id           uuid PRIMARY KEY,
  character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  from_sim_day integer NOT NULL,
  to_sim_day   integer NOT NULL,
  state_before jsonb NOT NULL,
  state_after  jsonb NOT NULL,
  headline     text,
  highlights   jsonb,
  seen         boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL
);
CREATE INDEX recaps_unseen_idx ON recaps (character_id) WHERE seen = false;

CREATE TABLE llm_calls (
  id            uuid PRIMARY KEY,
  user_id       uuid REFERENCES users(id) ON DELETE CASCADE,
  character_id  uuid REFERENCES characters(id) ON DELETE SET NULL,
  contract      text NOT NULL,
  provider      text NOT NULL,
  model         text NOT NULL,
  input_tokens  integer NOT NULL,
  output_tokens integer NOT NULL,
  -- true when token counts were estimated from text length (the provider reported no usage).
  estimated     boolean NOT NULL,
  cost_usd      double precision NOT NULL,
  ok            boolean NOT NULL,
  created_at    timestamptz NOT NULL
);
CREATE INDEX llm_calls_cap_idx ON llm_calls (user_id, contract, created_at);
