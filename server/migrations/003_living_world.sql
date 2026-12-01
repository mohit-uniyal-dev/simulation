-- Living-world redesign: locale packs, status effects, decision presenters, notification events, push tokens.

-- Lives that already exist stay in the placeless Global setting. New ones default to India in the app.
ALTER TABLE characters ADD COLUMN locale text NOT NULL DEFAULT 'GLOBAL';

ALTER TABLE sim_states ADD COLUMN effects jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE decisions ADD COLUMN presenter jsonb NOT NULL DEFAULT '{"kind":"self"}'::jsonb;
ALTER TABLE decisions ADD COLUMN line text;
-- What happens if the character decides alone. Null means the fixed consequence by risk level.
ALTER TABLE decisions ADD COLUMN default_outcome jsonb;

CREATE TABLE notification_events (
  id              uuid PRIMARY KEY,
  user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  character_id    uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  kind            text NOT NULL CHECK (kind IN ('crossroads_open', 'acted_alone', 'major_event')),
  title           text NOT NULL,
  body            text NOT NULL,
  decision_id     uuid REFERENCES decisions(id) ON DELETE CASCADE,
  payload         jsonb NOT NULL DEFAULT '{}'::jsonb,
  -- The game minute it becomes visible: when the decision opens, or when it happened.
  due_sim_minutes integer NOT NULL,
  created_at      timestamptz NOT NULL,
  sent_at         timestamptz,
  read_at         timestamptz
);
CREATE INDEX notification_events_unread_idx ON notification_events (character_id, due_sim_minutes DESC) WHERE read_at IS NULL;

CREATE TABLE devices (
  token      text PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform   text NOT NULL CHECK (platform IN ('ios', 'android', 'web')),
  updated_at timestamptz NOT NULL
);
CREATE INDEX devices_user_idx ON devices (user_id);
