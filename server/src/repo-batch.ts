import type {
  Aims,
  Character,
  Keepsake,
  Mind,
  CurrentActivity,
  NotificationEvent,
  StatusEffect,
  Decision,
  DecisionConsequence,
  LifeFacts,
  Needs,
  PlanBlock,
} from "@sim/shared";
import type { Queryable } from "./db";
import type { EngineEvent, EngineState } from "./engine/engine";
import { json, toCharacter } from "./repo";
import type { NewDecision, StateSnapshot } from "./repo-sim";

/**
 * Single-statement writes for the hot paths. Each function is one network round trip
 * and one atomic statement, however many rows it touches.
 */

/** An event row to insert. `applied` is false for plan events whose effects are still to come. */
export type EventRow = EngineEvent & { id: string; applied: boolean };

const EVENT_COLUMNS =
  "id, character_id, sim_minutes, sim_day, activity_type, scene_key, location, with_npc_ids, title, narrative, stat_deltas, importance, kind, decision_id, applied";

/** INSERT ... SELECT for a JSON array of events passed as parameter `$n`; the character id is `$1`. */
const insertEventsSql = (n: number) =>
  `INSERT INTO events (${EVENT_COLUMNS})
   SELECT x.id, $1::uuid, x.sim_minutes, x.sim_day, x.activity_type, x.scene_key, x.location, x.with_npc_ids,
          x.title, x.narrative, x.stat_deltas, x.importance, x.kind, x.decision_id, x.applied
   FROM jsonb_to_recordset($${n}::jsonb) AS x(id uuid, sim_minutes int, sim_day int, activity_type text, scene_key text,
     location text, with_npc_ids jsonb, title text, narrative text, stat_deltas jsonb, importance int, kind text,
     decision_id uuid, applied boolean)`;

const eventRecords = (events: EventRow[]) =>
  events.map((e) => ({
    id: e.id,
    sim_minutes: e.simMinutes,
    sim_day: Math.floor(e.simMinutes / 1440),
    activity_type: e.activityType,
    scene_key: e.sceneKey,
    location: e.location,
    with_npc_ids: e.withNpcIds,
    title: e.title,
    narrative: e.narrative,
    stat_deltas: e.statDeltas,
    importance: e.importance,
    kind: e.kind,
    decision_id: e.decisionId,
    applied: e.applied,
  }));

export interface AdvanceWrites {
  state: EngineState;
  /** A day plan created during this advance, if any. */
  plan: { simDay: number; source: "llm" | "template"; blocks: PlanBlock[]; createdAt: Date } | null;
  newDecisions: (NewDecision & { id: string })[];
  events: EventRow[];
  resolvedDecisions: { id: string; optionId: string; consequence: DecisionConsequence }[];
  appliedEventIds: string[];
  /** Affinity changes from decisions the character made alone. */
  npcDeltas: { id: string; delta: number }[];
  /** Notification events to queue. */
  notifications: NewNotification[];
  /** The Want and Fear, when they changed. */
  aims?: Aims | null;
  /** The full list of keepsakes, when one was added. */
  keepsakes?: Keepsake[] | null;
  /** Traits and the patterns behind them, when they changed. */
  mind?: Mind | null;
}

export type NewNotification = Omit<NotificationEvent, "characterId"> & { userId: string };

const notificationRecords = (items: NewNotification[], now: Date) =>
  items.map((n) => ({
    id: n.id,
    user_id: n.userId,
    kind: n.kind,
    title: n.title,
    body: n.body,
    decision_id: n.decisionId,
    payload: n.payload,
    due_sim_minutes: n.dueSimMinutes,
    created_at: now.toISOString(),
  }));

/** Stores everything one advance of the simulation produced. */
export async function persistAdvance(q: Queryable, characterId: string, w: AdvanceWrites, now: Date) {
  const s = w.state;
  await q.query(
    `WITH st AS (
       UPDATE sim_states SET last_advanced_sim_minutes = $2, current_activity = $3::jsonb, needs = $4::jsonb,
         money = $5, health_risk = $6, low_needs_streak_days = $7, effects = $13::jsonb, debt_days = $16, aims = COALESCE($17::jsonb, aims),
         keepsakes = COALESCE($18::jsonb, keepsakes), mind = COALESCE($19::jsonb, mind) WHERE character_id = $1::uuid
     ), pl AS (
       INSERT INTO day_plans (character_id, sim_day, source, blocks, created_at)
       SELECT $1::uuid, x.sim_day, x.source, x.blocks, x.created_at
       FROM jsonb_to_recordset($8::jsonb) AS x(sim_day int, source text, blocks jsonb, created_at timestamptz)
     ), nd AS (
       INSERT INTO decisions (id, character_id, sim_day, prompt, options, default_option_id,
         created_at_sim_minutes, expires_at_sim_minutes, status, presenter, line, default_outcome)
       SELECT x.id, $1::uuid, x.sim_day, x.prompt, x.options, x.default_option_id,
         x.created_at_sim_minutes, x.expires_at_sim_minutes, 'pending', x.presenter, x.line, x.default_outcome
       FROM jsonb_to_recordset($9::jsonb) AS x(id uuid, sim_day int, prompt text, options jsonb,
         default_option_id text, created_at_sim_minutes int, expires_at_sim_minutes int,
         presenter jsonb, line text, default_outcome jsonb)
     ), ev AS (
       ${insertEventsSql(10)}
     ), rd AS (
       UPDATE decisions d SET status = 'expired_auto', chosen_option_id = x.option_id, consequence = x.consequence
       FROM jsonb_to_recordset($11::jsonb) AS x(id uuid, option_id text, consequence jsonb)
       WHERE d.id = x.id
     ), ap AS (
       UPDATE events e SET applied = true
       WHERE e.id IN (SELECT (jsonb_array_elements_text($12::jsonb))::uuid)
     ), np AS (
       UPDATE npcs p SET affinity = GREATEST(-100, LEAST(100, p.affinity + x.delta))
       FROM jsonb_to_recordset($14::jsonb) AS x(id uuid, delta int)
       WHERE p.id = x.id AND p.character_id = $1::uuid
     ), nt AS (
       INSERT INTO notification_events (id, user_id, character_id, kind, title, body, decision_id, payload, due_sim_minutes, created_at)
       SELECT x.id, x.user_id, $1::uuid, x.kind, x.title, x.body, x.decision_id, x.payload, x.due_sim_minutes, x.created_at
       FROM jsonb_to_recordset($15::jsonb) AS x(id uuid, user_id uuid, kind text, title text, body text,
         decision_id uuid, payload jsonb, due_sim_minutes int, created_at timestamptz)
     )
     SELECT 1 AS ok`,
    [
      characterId,
      s.lastAdvancedSimMinutes,
      json(s.currentActivity),
      json(s.needs),
      s.money,
      s.healthRisk,
      s.lowNeedsStreakDays,
      json(
        w.plan
          ? [{ sim_day: w.plan.simDay, source: w.plan.source, blocks: w.plan.blocks, created_at: w.plan.createdAt.toISOString() }]
          : [],
      ),
      json(
        w.newDecisions.map((d) => ({
          id: d.id,
          sim_day: d.simDay,
          prompt: d.prompt,
          options: d.options,
          default_option_id: d.defaultOptionId,
          created_at_sim_minutes: d.createdAtSimMinutes,
          expires_at_sim_minutes: d.expiresAtSimMinutes,
          presenter: d.presenter,
          line: d.line,
          default_outcome: d.defaultOutcome ?? null,
        })),
      ),
      json(eventRecords(w.events)),
      json(w.resolvedDecisions.map((d) => ({ id: d.id, option_id: d.optionId, consequence: d.consequence }))),
      json(w.appliedEventIds),
      json(s.effects),
      json(w.npcDeltas),
      json(notificationRecords(w.notifications, now)),
      s.debtDays ?? 0,
      w.aims ? json(w.aims) : null,
      w.keepsakes ? json(w.keepsakes) : null,
      w.mind ? json(w.mind) : null,
    ],
  );
}

/** Stores the first Want and Fear of a life. Later changes are stored with the advance that caused them. */
export async function saveAims(q: Queryable, characterId: string, aims: Aims) {
  await q.query("UPDATE sim_states SET aims = $2::jsonb WHERE character_id = $1::uuid AND aims IS NULL", [characterId, json(aims)]);
}

/** Stores the traits and the patterns behind them, outside an advance (a choice, a nudge, an answer to an offer). */
export async function saveMind(q: Queryable, characterId: string, mind: Mind) {
  await q.query("UPDATE sim_states SET mind = $2::jsonb WHERE character_id = $1::uuid", [characterId, json(mind)]);
}

/** Stores a need nudge: the new needs and balance, its diary line, and the nudge itself. */
export async function persistNudge(
  q: Queryable,
  characterId: string,
  w: { needs: Needs; money: number; event: EventRow; nudgeId: string; text: string },
) {
  await q.query(
    `WITH st AS (
       UPDATE sim_states SET needs = $2::jsonb, money = $3 WHERE character_id = $1::uuid
     ), ev AS (
       ${insertEventsSql(4)}
     )
     INSERT INTO nudges (id, character_id, text, created_at_sim_minutes, outcome, event_id)
     VALUES ($5::uuid, $1::uuid, $6, $7, 'followed', NULL)`,
    [characterId, json(w.needs), w.money, json(eventRecords([w.event])), w.nudgeId, w.text, w.event.simMinutes],
  );
}

/** The game minute of the latest nudge with this text, or null. */
export async function lastNudgeAt(q: Queryable, characterId: string, texts: string[]): Promise<number | null> {
  const rows = await q.query(
    "SELECT max(created_at_sim_minutes) AS at FROM nudges WHERE character_id = $1 AND text = ANY($2::text[])",
    [characterId, texts],
  );
  return rows[0]?.at ?? null;
}

export interface ChoiceWrites {
  decision: Decision;
  optionId: string;
  consequence: DecisionConsequence;
  needs: Needs;
  money: number;
  healthRisk: number;
  currentActivity: CurrentActivity | null;
  effects: StatusEffect[];
  facts: LifeFacts;
  npcDeltas: { id: string; delta: number }[];
  events: EventRow[];
}

/** Stores the outcome of a decision the player made. */
export async function persistChoice(q: Queryable, characterId: string, w: ChoiceWrites) {
  await q.query(
    `WITH d AS (
       UPDATE decisions SET status = 'chosen', chosen_option_id = $2, consequence = $3::jsonb WHERE id = $4::uuid
     ), st AS (
       UPDATE sim_states SET needs = $5::jsonb, money = $6, health_risk = $7, current_activity = $8::jsonb,
         effects = $12::jsonb
       WHERE character_id = $1::uuid
     ), f AS (
       UPDATE life_stories SET facts = $9::jsonb WHERE character_id = $1::uuid
     ), n AS (
       UPDATE npcs p SET affinity = GREATEST(-100, LEAST(100, p.affinity + x.delta))
       FROM jsonb_to_recordset($10::jsonb) AS x(id uuid, delta int)
       WHERE p.id = x.id AND p.character_id = $1::uuid
     ), ev AS (
       ${insertEventsSql(11)}
     )
     SELECT 1 AS ok`,
    [
      characterId,
      w.optionId,
      json(w.consequence),
      w.decision.id,
      json(w.needs),
      w.money,
      w.healthRisk,
      json(w.currentActivity),
      json(w.facts),
      json(w.npcDeltas),
      json(eventRecords(w.events)),
      json(w.effects),
    ],
  );
}

/** Saves narration for several events at once. */
export async function setNarratives(q: Queryable, items: { id: string; text: string }[]) {
  if (items.length === 0) return;
  await q.query(
    `UPDATE events e SET narrative = x.text
     FROM jsonb_to_recordset($1::jsonb) AS x(id uuid, text text) WHERE e.id = x.id`,
    [json(items)],
  );
}

/** Records an absence, extending the unread recap if there is one. */
export async function upsertPendingRecap(
  q: Queryable,
  recapId: string,
  characterId: string,
  fromDay: number,
  toDay: number,
  before: StateSnapshot,
  after: StateSnapshot,
  now: Date,
) {
  await q.query(
    `WITH u AS (
       UPDATE recaps SET to_sim_day = $4, state_after = $6::jsonb
       WHERE character_id = $2::uuid AND seen = false RETURNING id
     )
     INSERT INTO recaps (id, character_id, from_sim_day, to_sim_day, state_before, state_after, created_at)
     SELECT $1::uuid, $2::uuid, $3, $4, $5::jsonb, $6::jsonb, $7::timestamptz
     WHERE NOT EXISTS (SELECT 1 FROM u)`,
    [recapId, characterId, fromDay, toDay, json(before), json(after), now.toISOString()],
  );
}

/** Moves the simulation start back, as if real time had passed. Returns null if the character is not this user's. */
export async function shiftSimStart(
  q: Queryable,
  characterId: string,
  userId: string,
  realMs: number,
): Promise<Character | null> {
  const rows = await q.query(
    `UPDATE characters SET sim_started_at = sim_started_at - ($3::double precision * interval '1 millisecond')
     WHERE id = $1::uuid AND user_id = $2::uuid AND sim_started_at IS NOT NULL
     RETURNING *`,
    [characterId, userId, realMs],
  );
  return rows[0] ? toCharacter(rows[0]) : null;
}
