import { randomUUID } from "node:crypto";
import {
  LIFE_STARTS_AT_MINUTES,
  NotificationPrefsSchema,
  seedBond,
  type Avatar,
  type Character,
  type GenerateLifeStoryOutput,
  type LifeStory,
  type Profession,
  type SimState,
  type Traits,
  type User,
} from "@sim/shared";
import type { Queryable, Row } from "./db";

/**
 * The database may be in another region, so every query is a network round trip.
 * Functions here do their work in as few statements as possible: related rows are
 * read with one join and written with one statement (data-modifying CTEs).
 */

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

export function toCharacter(r: Row): Character {
  return {
    id: r.id,
    userId: r.user_id,
    parentCharacterId: r.parent_character_id,
    name: r.name,
    gender: r.gender,
    startAgeYears: r.start_age_years,
    locale: r.locale ?? "GLOBAL",
    profession: r.profession ?? "designer",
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
    effects: r.effects ?? [],
    debtDays: r.debt_days ?? 0,
    aims: r.aims ?? null,
    keepsakes: r.keepsakes ?? [],
    mind: r.mind ?? null,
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
  const find = () =>
    q.query("SELECT * FROM users WHERE auth_provider = $1 AND auth_subject = $2", [provider, subject]);

  let rows = await find();
  if (!rows[0]) {
    await q.query(
      `INSERT INTO users (id, auth_provider, auth_subject, timezone, notification_prefs, created_at)
       VALUES ($1, $2, $3, 'UTC', $4::jsonb, $5)
       ON CONFLICT (auth_provider, auth_subject) DO NOTHING`,
      [randomUUID(), provider, subject, json(NotificationPrefsSchema.parse({})), now.toISOString()],
    );
    rows = await find();
  }
  return toUser(rows[0]!);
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
  locale: string;
  profession: Profession;
  traits: Traits;
  avatar: Avatar;
}

/**
 * Stores a character with its generated story, people and starting state in one statement.
 * With `activate`, it starts the simulation immediately and becomes the user's active character.
 */
export async function insertDraft(
  q: Queryable,
  input: NewCharacter,
  story: GenerateLifeStoryOutput,
  now: Date,
  opts: { activate?: boolean } = {},
): Promise<{ character: Character; lifeStory: LifeStory }> {
  const id = randomUUID();
  const status: Character["status"] = opts.activate ? "active" : "draft";
  const startedAt = opts.activate ? lifeStart(now).toISOString() : null;
  const npcs = story.npcs.map((n) => ({ id: randomUUID(), ...n, affinity: seedBond(n.affinity) }));

  await q.query(
    `WITH c AS (
       INSERT INTO characters (id, user_id, name, gender, start_age_years, traits, avatar, status, sim_started_at, created_at, locale, profession)
       VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6::jsonb, $7::jsonb, $8, $9::timestamptz, $10::timestamptz, $20, $21)
     ), l AS (
       INSERT INTO life_stories (character_id, backstory, facts, chapter, routine_template, portrait_prompt)
       VALUES ($1::uuid, $11, $12::jsonb, $13, $14::jsonb, $15)
     ), n AS (
       INSERT INTO npcs (id, character_id, name, role, affinity, summary)
       SELECT x.id, $1::uuid, x.name, x.role, x.affinity, x.summary
       FROM jsonb_to_recordset($16::jsonb) AS x(id uuid, name text, role text, affinity int, summary text)
     ), s AS (
       INSERT INTO sim_states (character_id, needs, money, last_advanced_sim_minutes) VALUES ($1::uuid, $17::jsonb, $18, ${LIFE_STARTS_AT_MINUTES})
     ), u AS (
       UPDATE users SET active_character_id = $1::uuid WHERE id = $2::uuid AND $19::boolean
     )
     SELECT 1 AS ok`,
    [
      id, input.userId, input.name, input.gender, input.startAgeYears, json(input.traits), json(input.avatar),
      status, startedAt, now.toISOString(),
      story.backstory, json(story.facts), story.chapter, json(story.routineTemplate), story.portraitPrompt,
      json(npcs), json(story.initialState.needs), story.initialState.money, Boolean(opts.activate),
      input.locale, input.profession,
    ],
  );

  return {
    character: {
      id,
      userId: input.userId,
      parentCharacterId: null,
      name: input.name,
      gender: input.gender,
      startAgeYears: input.startAgeYears,
      locale: input.locale,
      profession: input.profession,
      traits: input.traits,
      avatar: input.avatar,
      portraitUrl: null,
      status,
      simStartedAt: startedAt,
      totalPausedMs: 0,
      pausedAt: null,
      rerollsUsed: 0,
      diedAtSimMinutes: null,
      causeOfDeath: null,
      endingSummary: null,
    },
    lifeStory: {
      characterId: id,
      backstory: story.backstory,
      facts: story.facts,
      chapter: story.chapter,
      routineTemplate: story.routineTemplate,
    },
  };
}

/** Replaces the generated story, people and starting state of a draft after a re-roll. */
export async function replaceDraftStory(
  q: Queryable,
  characterId: string,
  story: GenerateLifeStoryOutput,
): Promise<{ character: Character; lifeStory: LifeStory }> {
  const npcs = story.npcs.map((n) => ({ id: randomUUID(), ...n, affinity: seedBond(n.affinity) }));
  await q.query("DELETE FROM npcs WHERE character_id = $1", [characterId]);
  await q.query(
    `WITH l AS (
       UPDATE life_stories SET backstory = $2, facts = $3::jsonb, chapter = $4, routine_template = $5::jsonb,
         portrait_prompt = $6 WHERE character_id = $1::uuid
     ), n AS (
       INSERT INTO npcs (id, character_id, name, role, affinity, summary)
       SELECT x.id, $1::uuid, x.name, x.role, x.affinity, x.summary
       FROM jsonb_to_recordset($7::jsonb) AS x(id uuid, name text, role text, affinity int, summary text)
     ), s AS (
       UPDATE sim_states SET needs = $8::jsonb, money = $9 WHERE character_id = $1::uuid
     ), c AS (
       UPDATE characters SET rerolls_used = rerolls_used + 1 WHERE id = $1::uuid
     )
     SELECT 1 AS ok`,
    [characterId, story.backstory, json(story.facts), story.chapter, json(story.routineTemplate),
      story.portraitPrompt, json(npcs), json(story.initialState.needs), story.initialState.money],
  );
  const bundle = (await loadBundle(q, characterId))!;
  return { character: bundle.character, lifeStory: bundle.story };
}

export interface Bundle {
  character: Character;
  story: LifeStory;
  state: SimState;
}

/** A character with its story and simulation state, in one round trip. */
export async function loadBundle(q: Queryable, characterId: string): Promise<Bundle | null> {
  const rows = await q.query(
    `SELECT to_jsonb(c) AS character, to_jsonb(l) AS story, to_jsonb(s) AS state
     FROM characters c
     JOIN life_stories l ON l.character_id = c.id
     JOIN sim_states s ON s.character_id = c.id
     WHERE c.id = $1`,
    [characterId],
  );
  const r = rows[0];
  if (!r) return null;
  return { character: toCharacter(r.character), story: toLifeStory(r.story), state: toSimState(r.state) };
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

/**
 * When a life that starts "now" began: far enough back that its clock reads 07:30 on day 1.
 * One game minute is one real second.
 */
const lifeStart = (now: Date) => new Date(now.getTime() - LIFE_STARTS_AT_MINUTES * 1000);

/** Starts the simulation for a draft and makes it the user's active character. */
export async function activateCharacter(q: Queryable, id: string, userId: string, now: Date): Promise<Character> {
  const rows = await q.query(
    `WITH c AS (
       UPDATE characters SET status = 'active', sim_started_at = $2::timestamptz WHERE id = $1::uuid RETURNING *
     ), u AS (
       UPDATE users SET active_character_id = $1::uuid WHERE id = $3::uuid
     ), s AS (
       UPDATE sim_states SET last_advanced_sim_minutes = ${LIFE_STARTS_AT_MINUTES} WHERE character_id = $1::uuid
     )
     SELECT * FROM c`,
    [id, lifeStart(now).toISOString(), userId],
  );
  return toCharacter(rows[0]!);
}

/** Removes a character and everything attached to it. Used by the demo reset. */
/**
 * Ends a life early: the character is marked abandoned (a life that has already ended
 * keeps its status) and stops being the user's active character. One statement.
 */
export async function abandonCharacter(q: Queryable, id: string, userId: string, now: Date): Promise<Character | null> {
  const rows = await q.query(
    `WITH u AS (
       UPDATE users SET active_character_id = NULL WHERE id = $2::uuid AND active_character_id = $1::uuid
     )
     UPDATE characters SET
       status = CASE WHEN status = 'deceased' THEN status ELSE 'abandoned' END,
       -- The clock stops where the life was left.
       paused_at = CASE WHEN status IN ('active', 'draft') THEN $3::timestamptz ELSE paused_at END
     WHERE id = $1::uuid AND user_id = $2::uuid
     RETURNING *`,
    [id, userId, now.toISOString()],
  );
  return rows[0] ? toCharacter(rows[0]) : null;
}

/** Tester control: sets the bank balance. */
export async function setMoney(q: Queryable, characterId: string, money: number) {
  await q.query("UPDATE sim_states SET money = $2 WHERE character_id = $1", [characterId, money]);
}

export async function deleteCharacter(q: Queryable, id: string) {
  await q.query("DELETE FROM characters WHERE id = $1", [id]);
}
