import { randomUUID } from "node:crypto";
import type {
  AiContractName,
  DefaultOutcome,
  NotificationEvent,
  CauseOfDeath,
  Character,
  Decision,
  DecisionConsequence,
  EndingSummary,
  LifeFacts,
  Needs,
  Npc,
  PlanBlock,
  SimEvent,
  User,
} from "@sim/shared";
import type { Queryable, Row } from "./db";
import type { EngineEvent, EngineState } from "./engine/engine";
import type { LlmCallRecord, UsageStore } from "./llm/gateway";
import { json, toUser } from "./repo";

/** Data access for the simulation: plans, decisions, events, lifecycle, recaps, LLM usage. */

function toNpc(r: Row): Npc {
  return {
    id: r.id,
    characterId: r.character_id,
    name: r.name,
    role: r.role,
    affinity: r.affinity,
    summary: r.summary,
    alive: r.alive,
  };
}

function toDecision(r: Row): Decision {
  return {
    id: r.id,
    characterId: r.character_id,
    simDay: r.sim_day,
    prompt: r.prompt,
    options: r.options,
    defaultOptionId: r.default_option_id,
    presenter: r.presenter ?? { kind: "self" },
    line: r.line ?? null,
    createdAtSimMinutes: r.created_at_sim_minutes,
    expiresAtSimMinutes: r.expires_at_sim_minutes,
    status: r.status,
    chosenOptionId: r.chosen_option_id,
    consequence: r.consequence,
  };
}

function toEvent(r: Row): SimEvent {
  return {
    id: r.id,
    characterId: r.character_id,
    simMinutes: r.sim_minutes,
    simDay: r.sim_day,
    activityType: r.activity_type,
    sceneKey: r.scene_key,
    location: r.location,
    withNpcIds: r.with_npc_ids,
    title: r.title,
    narrative: r.narrative,
    statDeltas: r.stat_deltas,
    importance: r.importance,
    kind: r.kind,
    decisionId: r.decision_id,
  };
}

export async function getUser(q: Queryable, id: string): Promise<User | null> {
  const rows = await q.query("SELECT * FROM users WHERE id = $1", [id]);
  return rows[0] ? toUser(rows[0]) : null;
}

export async function getNpcs(q: Queryable, characterId: string): Promise<Npc[]> {
  const rows = await q.query("SELECT * FROM npcs WHERE character_id = $1 ORDER BY name", [characterId]);
  return rows.map(toNpc);
}

export async function addNpcAffinity(q: Queryable, npcId: string, characterId: string, delta: number) {
  await q.query(
    "UPDATE npcs SET affinity = GREATEST(-100, LEAST(100, affinity + $3)) WHERE id::text = $1 AND character_id = $2",
    [npcId, characterId, delta],
  );
}

export async function updateFacts(q: Queryable, characterId: string, facts: LifeFacts) {
  await q.query("UPDATE life_stories SET facts = $2::jsonb WHERE character_id = $1", [characterId, json(facts)]);
}

// ---------- Sim state ----------

export async function saveSimState(q: Queryable, characterId: string, s: EngineState) {
  await q.query(
    `UPDATE sim_states SET last_advanced_sim_minutes = $2, current_activity = $3::jsonb, needs = $4::jsonb,
       money = $5, health_risk = $6, low_needs_streak_days = $7 WHERE character_id = $1`,
    [characterId, s.lastAdvancedSimMinutes, json(s.currentActivity), json(s.needs), s.money, s.healthRisk, s.lowNeedsStreakDays],
  );
}

// ---------- Day plans ----------

export async function getDayPlans(
  q: Queryable,
  characterId: string,
  fromDay: number,
  toDay: number,
): Promise<Map<number, PlanBlock[]>> {
  const rows = await q.query(
    "SELECT sim_day, blocks FROM day_plans WHERE character_id = $1 AND sim_day BETWEEN $2 AND $3",
    [characterId, fromDay, toDay],
  );
  return new Map(rows.map((r) => [r.sim_day as number, r.blocks as PlanBlock[]]));
}

export async function insertDayPlan(
  q: Queryable,
  characterId: string,
  simDay: number,
  source: "llm" | "template",
  blocks: PlanBlock[],
  now: Date,
) {
  await q.query(
    "INSERT INTO day_plans (character_id, sim_day, source, blocks, created_at) VALUES ($1, $2, $3, $4::jsonb, $5)",
    [characterId, simDay, source, json(blocks), now.toISOString()],
  );
}

// ---------- Decisions ----------

export type NewDecision = Omit<Decision, "id" | "status" | "chosenOptionId" | "consequence"> & {
  defaultOutcome?: DefaultOutcome | null;
};

/** A pending decision as the engine needs it: with what happens if nobody chooses. */
export type DueDecision = Decision & { defaultOutcome: DefaultOutcome | null };

export async function insertDecision(q: Queryable, d: NewDecision) {
  await q.query(
    `INSERT INTO decisions (id, character_id, sim_day, prompt, options, default_option_id,
       created_at_sim_minutes, expires_at_sim_minutes, status)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, 'pending')`,
    [randomUUID(), d.characterId, d.simDay, d.prompt, json(d.options), d.defaultOptionId, d.createdAtSimMinutes, d.expiresAtSimMinutes],
  );
}

export async function getDecision(q: Queryable, id: string): Promise<Decision | null> {
  const rows = await q.query("SELECT * FROM decisions WHERE id = $1", [id]);
  return rows[0] ? toDecision(rows[0]) : null;
}

/** Pending decisions the player can act on right now. */
export async function getOpenDecisions(q: Queryable, characterId: string, simMinutes: number): Promise<Decision[]> {
  const rows = await q.query(
    `SELECT * FROM decisions WHERE character_id = $1 AND status = 'pending'
       AND created_at_sim_minutes <= $2 AND expires_at_sim_minutes > $2
     ORDER BY expires_at_sim_minutes`,
    [characterId, simMinutes],
  );
  return rows.map(toDecision);
}

/** Pending decisions that expire before `target`: the engine resolves these. */
export async function getDueDecisions(q: Queryable, characterId: string, target: number): Promise<DueDecision[]> {
  const rows = await q.query(
    "SELECT * FROM decisions WHERE character_id = $1 AND status = 'pending' AND expires_at_sim_minutes < $2",
    [characterId, target],
  );
  return rows.map((r) => ({ ...toDecision(r), defaultOutcome: r.default_outcome ?? null }));
}

export async function resolveDecision(
  q: Queryable,
  id: string,
  status: "chosen" | "expired_auto",
  optionId: string,
  consequence: DecisionConsequence | null,
) {
  await q.query(
    "UPDATE decisions SET status = $2, chosen_option_id = $3, consequence = $4::jsonb WHERE id = $1",
    [id, status, optionId, json(consequence)],
  );
}

export async function countChosenDecisions(q: Queryable, characterId: string): Promise<number> {
  const rows = await q.query(
    "SELECT count(*)::int AS n FROM decisions WHERE character_id = $1 AND status = 'chosen'",
    [characterId],
  );
  return rows[0]!.n;
}

// ---------- Events ----------

export async function insertEvent(
  q: Queryable,
  characterId: string,
  e: EngineEvent,
  applied = true,
): Promise<string> {
  const id = randomUUID();
  await q.query(
    `INSERT INTO events (id, character_id, sim_minutes, sim_day, activity_type, scene_key, location, with_npc_ids,
       title, narrative, stat_deltas, importance, kind, decision_id, applied)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11::jsonb, $12, $13, $14, $15)`,
    [id, characterId, e.simMinutes, Math.floor(e.simMinutes / 1440), e.activityType, e.sceneKey, e.location,
      json(e.withNpcIds), e.title, e.narrative, json(e.statDeltas), e.importance, e.kind, e.decisionId, applied],
  );
  return id;
}

export async function getUnappliedEvents(q: Queryable, characterId: string, target: number): Promise<SimEvent[]> {
  const rows = await q.query(
    "SELECT * FROM events WHERE character_id = $1 AND applied = false AND sim_minutes < $2",
    [characterId, target],
  );
  return rows.map(toEvent);
}

export async function markEventsApplied(q: Queryable, ids: string[]) {
  for (const id of ids) await q.query("UPDATE events SET applied = true WHERE id = $1", [id]);
}

export async function getTimeline(
  q: Queryable,
  characterId: string,
  upToSimMinutes: number,
  limit: number,
): Promise<SimEvent[]> {
  const rows = await q.query(
    `SELECT * FROM events WHERE character_id = $1 AND sim_minutes <= $2
     ORDER BY sim_minutes DESC, importance DESC, id LIMIT $3`,
    [characterId, upToSimMinutes, limit],
  );
  return rows.map(toEvent);
}

export async function countEvents(q: Queryable, characterId: string): Promise<number> {
  const rows = await q.query("SELECT count(*)::int AS n FROM events WHERE character_id = $1", [characterId]);
  return rows[0]!.n;
}

export async function setNarrative(q: Queryable, eventId: string, text: string) {
  await q.query("UPDATE events SET narrative = $2 WHERE id = $1", [eventId, text]);
}

/** The most important events in a range of game days, oldest first. */
export async function getNotableEvents(
  q: Queryable,
  characterId: string,
  fromDay: number,
  toDay: number,
  minImportance: number,
  limit: number,
): Promise<SimEvent[]> {
  const rows = await q.query(
    `SELECT * FROM (
       SELECT * FROM events WHERE character_id = $1 AND sim_day BETWEEN $2 AND $3
         AND importance >= $4 AND kind <> 'death' AND applied = true
       ORDER BY importance DESC, sim_minutes DESC LIMIT $5
     ) t ORDER BY sim_minutes`,
    [characterId, fromDay, toDay, minImportance, limit],
  );
  return rows.map(toEvent);
}

// ---------- Lifecycle ----------

export async function markDeceased(q: Queryable, c: Character, atSimMinutes: number, cause: CauseOfDeath) {
  await q.query(
    "UPDATE characters SET status = 'deceased', died_at_sim_minutes = $2, cause_of_death = $3::jsonb WHERE id = $1",
    [c.id, atSimMinutes, json(cause)],
  );
  await q.query("UPDATE users SET active_character_id = NULL WHERE id = $1 AND active_character_id = $2", [
    c.userId,
    c.id,
  ]);
  await q.query(
    "UPDATE decisions SET status = 'expired_auto', chosen_option_id = default_option_id WHERE character_id = $1 AND status = 'pending'",
    [c.id],
  );
  await q.query("DELETE FROM events WHERE character_id = $1 AND applied = false", [c.id]);
}

export async function setEndingSummary(q: Queryable, characterId: string, summary: EndingSummary) {
  await q.query("UPDATE characters SET ending_summary = $2::jsonb WHERE id = $1", [characterId, json(summary)]);
}

export async function pauseCharacter(q: Queryable, id: string, now: Date) {
  await q.query("UPDATE characters SET status = 'paused', paused_at = $2 WHERE id = $1", [id, now.toISOString()]);
}

export async function resumeCharacter(q: Queryable, id: string, addPausedMs: number) {
  await q.query(
    "UPDATE characters SET status = 'active', paused_at = NULL, total_paused_ms = total_paused_ms + $2 WHERE id = $1",
    [id, Math.round(addPausedMs)],
  );
}

/** Development only: moves the simulation start back so real time appears to have passed. */
export async function setSimStart(q: Queryable, id: string, startedAt: Date) {
  await q.query("UPDATE characters SET sim_started_at = $2 WHERE id = $1", [id, startedAt.toISOString()]);
}

// ---------- Recaps and memories ----------

export interface StateSnapshot {
  needs: Needs;
  money: number;
}

export interface RecapRow {
  id: string;
  fromSimDay: number;
  toSimDay: number;
  stateBefore: StateSnapshot;
  stateAfter: StateSnapshot;
}

export async function getUnseenRecap(q: Queryable, characterId: string): Promise<RecapRow | null> {
  const rows = await q.query(
    "SELECT * FROM recaps WHERE character_id = $1 AND seen = false ORDER BY created_at DESC LIMIT 1",
    [characterId],
  );
  const r = rows[0];
  if (!r) return null;
  return {
    id: r.id,
    fromSimDay: r.from_sim_day,
    toSimDay: r.to_sim_day,
    stateBefore: r.state_before,
    stateAfter: r.state_after,
  };
}

/** Records an absence. Extends the existing unseen recap if the player has not read it yet. */
export async function upsertPendingRecap(
  q: Queryable,
  characterId: string,
  fromDay: number,
  toDay: number,
  before: StateSnapshot,
  after: StateSnapshot,
  now: Date,
) {
  const existing = await getUnseenRecap(q, characterId);
  if (existing) {
    await q.query("UPDATE recaps SET to_sim_day = $2, state_after = $3::jsonb WHERE id = $1", [
      existing.id,
      toDay,
      json(after),
    ]);
    return;
  }
  await q.query(
    `INSERT INTO recaps (id, character_id, from_sim_day, to_sim_day, state_before, state_after, created_at)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7)`,
    [randomUUID(), characterId, fromDay, toDay, json(before), json(after), now.toISOString()],
  );
}

export async function markRecapSeen(q: Queryable, id: string, headline: string, highlights: unknown) {
  await q.query("UPDATE recaps SET seen = true, headline = $2, highlights = $3::jsonb WHERE id = $1", [
    id,
    headline,
    json(highlights),
  ]);
}

export async function insertMemory(
  q: Queryable,
  characterId: string,
  level: "day" | "week" | "chapter",
  fromDay: number,
  toDay: number,
  summary: string,
) {
  await q.query(
    "INSERT INTO memories (id, character_id, level, from_sim_day, to_sim_day, summary) VALUES ($1, $2, $3, $4, $5, $6)",
    [randomUUID(), characterId, level, fromDay, toDay, summary],
  );
}

export async function getRecentMemories(
  q: Queryable,
  characterId: string,
  level: "day" | "week" | "chapter",
  limit: number,
): Promise<string[]> {
  const rows = await q.query(
    "SELECT summary FROM memories WHERE character_id = $1 AND level = $2 ORDER BY to_sim_day DESC LIMIT $3",
    [characterId, level, limit],
  );
  return rows.map((r) => r.summary as string).reverse();
}

// ---------- Notifications and push tokens ----------

/**
 * Unread events that have come due. A "crossroads opened" event is only returned
 * while its decision can still be answered.
 */
export async function getUnreadNotifications(
  q: Queryable,
  characterId: string,
  simMinutes: number,
  limit = 10,
): Promise<NotificationEvent[]> {
  const rows = await q.query(
    `SELECT n.* FROM notification_events n
     WHERE n.character_id = $1 AND n.read_at IS NULL AND n.due_sim_minutes <= $2
       AND (n.kind <> 'crossroads_open' OR EXISTS (
         SELECT 1 FROM decisions d
         WHERE d.id = n.decision_id AND d.status = 'pending' AND d.expires_at_sim_minutes > $2))
     ORDER BY n.due_sim_minutes DESC, n.created_at DESC LIMIT $3`,
    [characterId, simMinutes, limit],
  );
  return rows.map((r) => ({
    id: r.id,
    characterId: r.character_id,
    kind: r.kind,
    title: r.title,
    body: r.body,
    decisionId: r.decision_id,
    payload: r.payload ?? {},
    dueSimMinutes: r.due_sim_minutes,
  }));
}

export async function markNotificationsRead(q: Queryable, userId: string, ids: string[], now: Date): Promise<number> {
  const rows = await q.query(
    `UPDATE notification_events SET read_at = $3::timestamptz
     WHERE user_id = $1::uuid AND read_at IS NULL
       AND id IN (SELECT (jsonb_array_elements_text($2::jsonb))::uuid)
     RETURNING id`,
    [userId, json(ids), now.toISOString()],
  );
  return rows.length;
}

/** Registers or refreshes a device's push token. */
export async function registerDevice(q: Queryable, userId: string, token: string, platform: string, now: Date) {
  await q.query(
    `INSERT INTO devices (token, user_id, platform, updated_at) VALUES ($1, $2::uuid, $3, $4::timestamptz)
     ON CONFLICT (token) DO UPDATE SET user_id = EXCLUDED.user_id, platform = EXCLUDED.platform, updated_at = EXCLUDED.updated_at`,
    [token, userId, platform, now.toISOString()],
  );
}

/** The newest diary line at or before `simMinutes`. */
export async function getLatestEntry(
  q: Queryable,
  characterId: string,
  simMinutes: number,
): Promise<{ title: string; simMinutes: number } | null> {
  const rows = await q.query(
    `SELECT title, sim_minutes FROM events WHERE character_id = $1 AND sim_minutes <= $2
     ORDER BY sim_minutes DESC, importance DESC LIMIT 1`,
    [characterId, simMinutes],
  );
  return rows[0] ? { title: rows[0].title, simMinutes: rows[0].sim_minutes } : null;
}

// ---------- LLM usage ----------

export function usageStore(q: Queryable): UsageStore {
  return {
    async record(c: LlmCallRecord) {
      await q.query(
        `INSERT INTO llm_calls (id, user_id, character_id, contract, provider, model, input_tokens, output_tokens,
           estimated, cost_usd, ok, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [randomUUID(), c.userId ?? null, c.characterId ?? null, c.contract, c.provider, c.model, c.inputTokens,
          c.outputTokens, c.estimated, c.costUsd, c.ok, c.at.toISOString()],
      );
    },
    async countSince(userId: string, contract: AiContractName, since: Date) {
      const rows = await q.query(
        "SELECT count(*)::int AS n FROM llm_calls WHERE user_id = $1 AND contract = $2 AND created_at > $3",
        [userId, contract, since.toISOString()],
      );
      return rows[0]!.n;
    },
  };
}
