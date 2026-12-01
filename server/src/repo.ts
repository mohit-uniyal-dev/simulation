import { randomUUID } from "node:crypto";
import {
  NotificationPrefsSchema,
  type Avatar,
  type Character,
  type GenerateLifeStoryOutput,
  type LifeStory,
  type SimState,
  type Traits,
  type User,
} from "@sim/shared";
import type { Queryable, Row } from "./db";

const iso = (v: unknown): string | null => (v == null ? null : new Date(v as any).toISOString());

export const json = (v: unknown) => JSON.stringify(v);

export function toUser(r: Row): User {
  return {
    id: r.id,
    authProvider: r.auth_provider,
    authSubject: r.auth_subject,
    timezone: r.timezone,
    notificationPrefs: r.notification_prefs,
    activeCharacterId: r.active_character_id,
    createdAt: iso(r.created_at)!,
  };
}

function toCharacter(r: Row): Character {
  return {
    id: r.id,
    userId: r.user_id,
    parentCharacterId: r.parent_character_id,
    name: r.name,
    gender: r.gender,
    startAgeYears: r.start_age_years,
    traits: r.traits,
    avatar: r.avatar,
    portraitUrl: r.portrait_url,
    status: r.status,
    simStartedAt: iso(r.sim_started_at),
    totalPausedMs: Number(r.total_paused_ms),
    pausedAt: iso(r.paused_at),
    rerollsUsed: r.rerolls_used,
    diedAtSimMinutes: r.died_at_sim_minutes,
    causeOfDeath: r.cause_of_death,
    endingSummary: r.ending_summary,
  };
}

function toLifeStory(r: Row): LifeStory {
  return {
    characterId: r.character_id,
    backstory: r.backstory,
    facts: r.facts,
    chapter: r.chapter,
    routineTemplate: r.routine_template,
  };
}

function toSimState(r: Row): SimState {
  return {
    characterId: r.character_id,
    lastAdvancedSimMinutes: r.last_advanced_sim_minutes,
    currentActivity: r.current_activity,
    needs: r.needs,
    money: r.money,
    healthRisk: Number(r.health_risk),
    lowNeedsStreakDays: r.low_needs_streak_days,
  };
}

// ---------- Users ----------

/**
 * Demo identity: one user per device id (a random id the app keeps in local storage).
 * Requests without one share the "dev-user" account. This is not authentication:
 * anyone who knows a device id can act as that user.
 */
export async function ensureUser(q: Queryable, deviceId: string | undefined, now: Date): Promise<User> {
  const provider = deviceId ? "device" : "dev";
  const subject = deviceId ?? "dev-user";
  await q.query(
    `INSERT INTO users (id, auth_provider, auth_subject, timezone, notification_prefs, created_at)
     VALUES ($1, $2, $3, 'UTC', $4::jsonb, $5)
     ON CONFLICT (auth_provider, auth_subject) DO NOTHING`,
    [randomUUID(), provider, subject, json(NotificationPrefsSchema.parse({})), now.toISOString()],
  );
  const rows = await q.query("SELECT * FROM users WHERE auth_provider = $1 AND auth_subject = $2", [provider, subject]);
  return toUser(rows[0]!);
}

/** Removes a character and everything attached to it. Used by the demo reset. */
export async function deleteCharacter(q: Queryable, id: string) {
  await q.query("DELETE FROM characters WHERE id = $1", [id]);
}

export async function setActiveCharacter(q: Queryable, userId: string, characterId: string | null) {
  await q.query("UPDATE users SET active_character_id = $2 WHERE id = $1", [userId, characterId]);
}

// ---------- Characters ----------

export interface NewCharacter {
  userId: string;
  name: string;
  gender: string;
  startAgeYears: number;
  traits: Traits;
  avatar: Avatar;
}

/** Stores a draft character with its generated story, people and starting state. */
export async function insertDraft(
  q: Queryable,
  input: NewCharacter,
  story: GenerateLifeStoryOutput,
  now: Date,
): Promise<{ character: Character; lifeStory: LifeStory }> {
  const id = randomUUID();
  await q.query(
    `INSERT INTO characters (id, user_id, name, gender, start_age_years, traits, avatar, status, created_at)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, 'draft', $8)`,
    [id, input.userId, input.name, input.gender, input.startAgeYears, json(input.traits), json(input.avatar), now.toISOString()],
  );
  await q.query(
    `INSERT INTO life_stories (character_id, backstory, facts, chapter, routine_template, portrait_prompt)
     VALUES ($1, $2, $3::jsonb, $4, $5::jsonb, $6)`,
    [id, story.backstory, json(story.facts), story.chapter, json(story.routineTemplate), story.portraitPrompt],
  );
  for (const npc of story.npcs) {
    await q.query(
      "INSERT INTO npcs (id, character_id, name, role, affinity, summary) VALUES ($1, $2, $3, $4, $5, $6)",
      [randomUUID(), id, npc.name, npc.role, npc.affinity, npc.summary],
    );
  }
  await q.query(
    "INSERT INTO sim_states (character_id, needs, money) VALUES ($1, $2::jsonb, $3)",
    [id, json(story.initialState.needs), story.initialState.money],
  );
  return { character: (await getCharacter(q, id))!, lifeStory: (await getLifeStory(q, id))! };
}

/** Replaces the generated story, people and starting state of a draft after a re-roll. */
export async function replaceDraftStory(
  q: Queryable,
  characterId: string,
  story: GenerateLifeStoryOutput,
): Promise<{ character: Character; lifeStory: LifeStory }> {
  await q.query(
    `UPDATE life_stories SET backstory = $2, facts = $3::jsonb, chapter = $4, routine_template = $5::jsonb,
       portrait_prompt = $6 WHERE character_id = $1`,
    [characterId, story.backstory, json(story.facts), story.chapter, json(story.routineTemplate), story.portraitPrompt],
  );
  await q.query("DELETE FROM npcs WHERE character_id = $1", [characterId]);
  for (const npc of story.npcs) {
    await q.query(
      "INSERT INTO npcs (id, character_id, name, role, affinity, summary) VALUES ($1, $2, $3, $4, $5, $6)",
      [randomUUID(), characterId, npc.name, npc.role, npc.affinity, npc.summary],
    );
  }
  await q.query("UPDATE sim_states SET needs = $2::jsonb, money = $3 WHERE character_id = $1", [
    characterId,
    json(story.initialState.needs),
    story.initialState.money,
  ]);
  await q.query("UPDATE characters SET rerolls_used = rerolls_used + 1 WHERE id = $1", [characterId]);
  return { character: (await getCharacter(q, characterId))!, lifeStory: (await getLifeStory(q, characterId))! };
}

export async function getCharacter(q: Queryable, id: string): Promise<Character | null> {
  const rows = await q.query("SELECT * FROM characters WHERE id = $1", [id]);
  return rows[0] ? toCharacter(rows[0]) : null;
}

export async function getLifeStory(q: Queryable, characterId: string): Promise<LifeStory | null> {
  const rows = await q.query("SELECT * FROM life_stories WHERE character_id = $1", [characterId]);
  return rows[0] ? toLifeStory(rows[0]) : null;
}

export async function getSimState(q: Queryable, characterId: string): Promise<SimState | null> {
  const rows = await q.query("SELECT * FROM sim_states WHERE character_id = $1", [characterId]);
  return rows[0] ? toSimState(rows[0]) : null;
}

export async function countNpcs(q: Queryable, characterId: string): Promise<number> {
  const rows = await q.query("SELECT count(*)::int AS n FROM npcs WHERE character_id = $1", [characterId]);
  return rows[0]!.n;
}

export async function activateCharacter(q: Queryable, id: string, now: Date): Promise<Character> {
  await q.query("UPDATE characters SET status = 'active', sim_started_at = $2 WHERE id = $1", [
    id,
    now.toISOString(),
  ]);
  return (await getCharacter(q, id))!;
}
