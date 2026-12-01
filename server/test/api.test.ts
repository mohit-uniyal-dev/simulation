import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CharacterDraftResponseSchema, NowResponseSchema } from "@sim/shared";
import { buildApp } from "../src/app";
import { createDb, migrate, type Db } from "../src/db";
import { LlmGateway } from "../src/llm/gateway";
import { MockProvider } from "../src/llm/mock";

const EXPECTED_TABLES = [
  "characters",
  "day_plans",
  "decisions",
  "events",
  "life_stories",
  "memories",
  "npcs",
  "nudges",
  "sim_states",
  "users",
];

const body = {
  name: "Maya",
  gender: "female",
  traits: {
    temperament: 3,
    ambition: 4,
    sociability: 2,
    riskTolerance: 5,
    healthHabits: 3,
    values: ["family"],
    interests: ["climbing"],
    background: "Grew up in a small coastal town.",
  },
  avatar: { body: "slim", skin: "tan", hair: "bob", hairColor: "black", outfit: "casual", accessory: null },
};

let db: Db;
let app: FastifyInstance;
let clock = new Date("2026-01-01T00:00:00Z");
const advance = (ms: number) => (clock = new Date(clock.getTime() + ms));

beforeAll(async () => {
  db = createDb(); // in-memory embedded Postgres
  await migrate(db);
  app = await buildApp({ db, gateway: new LlmGateway(new MockProvider()), now: () => clock });
});

afterAll(async () => {
  await app.close();
  await db.close();
});

describe("migrations", () => {
  it("creates every table in the spec", async () => {
    const rows = await db.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name",
    );
    const names = rows.map((r) => r.table_name);
    for (const table of EXPECTED_TABLES) expect(names).toContain(table);
  });

  it("is idempotent", async () => {
    expect(await migrate(db)).toEqual([]);
  });

  it("enforces the status check, including deceased", async () => {
    await expect(
      db.query(
        `INSERT INTO characters (id, user_id, name, gender, start_age_years, traits, avatar, status, created_at)
         VALUES (gen_random_uuid(), gen_random_uuid(), 'x', 'x', 22, '{}', '{}', 'zombie', now())`,
      ),
    ).rejects.toThrow();
  });
});

describe("character lifecycle", () => {
  let id: string;

  it("rejects an invalid body", async () => {
    const res = await app.inject({ method: "POST", url: "/characters", payload: { name: "" } });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe("bad_request");
  });

  it("creates a draft with a valid, stored life story", async () => {
    const res = await app.inject({ method: "POST", url: "/characters", payload: body });
    expect(res.statusCode).toBe(201);
    const parsed = CharacterDraftResponseSchema.parse(res.json());
    id = parsed.character.id;
    expect(parsed.character.status).toBe("draft");
    expect(parsed.character.startAgeYears).toBe(22);

    const stories = await db.query("SELECT * FROM life_stories WHERE character_id = $1", [id]);
    expect(stories).toHaveLength(1);
    expect(stories[0]!.facts.occupation).toBe(parsed.lifeStory.facts.occupation);
    expect(Array.isArray(stories[0]!.routine_template)).toBe(true);
    const npcs = await db.query("SELECT 1 FROM npcs WHERE character_id = $1", [id]);
    expect(npcs.length).toBeGreaterThanOrEqual(2);
    const states = await db.query("SELECT needs FROM sim_states WHERE character_id = $1", [id]);
    expect(states[0]!.needs.energy).toBe(80);
  });

  it("reports a draft as not started", async () => {
    const now = NowResponseSchema.parse((await app.inject(`/characters/${id}/now`)).json());
    expect(now.simMinutes).toBe(0);
    expect(now.currentActivity).toBeNull();
  });

  it("confirms the draft and starts the clock", async () => {
    const res = await app.inject({ method: "POST", url: `/characters/${id}/confirm` });
    expect(res.statusCode).toBe(200);
    expect(res.json().character.status).toBe("active");
    // The clock is set so the life opens at 07:30 on its first morning, not at midnight.
    expect(res.json().character.simStartedAt).toBe(new Date(clock.getTime() - 450_000).toISOString());
  });

  it("advances 60 game minutes after one real minute", async () => {
    advance(60_000);
    const now = NowResponseSchema.parse((await app.inject(`/characters/${id}/now`)).json());
    expect(now.simMinutes).toBe(450 + 60);
    expect(now.simDay).toBe(0);
    expect(now.ageYears).toBe(22);
    expect(now.status).toBe("active");
    // 08:30 on the first morning: up and about, not asleep.
    expect(now.currentActivity?.type).not.toBe("sleep");
  });

  it("rolls over the game day after 24 real minutes and changes activity", async () => {
    advance(24.5 * 60_000); // day 1, 09:00 (the life began at 07:30)
    const now = NowResponseSchema.parse((await app.inject(`/characters/${id}/now`)).json());
    expect(now.simMinutes).toBe(33 * 60);
    expect(now.simDay).toBe(1);
    expect(now.currentActivity?.sceneKey).toBe("office_desk_work");
    expect(now.currentActivity?.startedAt).toBe(1440 + 540);
  });

  it("ages one year after 25 game days", async () => {
    advance(25 * 24 * 60_000);
    const now = NowResponseSchema.parse((await app.inject(`/characters/${id}/now`)).json());
    expect(now.ageYears).toBe(23);
  });

  it("refuses a second character while one is active", async () => {
    const res = await app.inject({ method: "POST", url: "/characters", payload: body });
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe("active_character_exists");
  });

  it("returns 404 for unknown characters", async () => {
    const res = await app.inject("/characters/3f0a1c8e-5b7d-4c2a-9e1f-0a2b3c4d5e6f/now");
    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe("not_found");
  });
});

describe("pause is a tester control", () => {
  it("refuses to pause or resume a life outside dev and demo mode", async () => {
    // This app is built the way production runs: no dev routes, no demo mode.
    for (const action of ["pause", "resume"]) {
      const res = await app.inject({ method: "POST", url: `/characters/3f0c1a52-8f0e-4c53-9d0a-6f1f5f0c2b11/${action}` });
      expect(res.statusCode).toBe(403);
      expect(res.json().error.code).toBe("forbidden");
    }
    expect((await app.inject({ method: "GET", url: "/health" })).json().timeTravel).toBe(false);
  });
});

describe("generation failure", () => {
  it("returns 502 generation_failed when the model output stays invalid", async () => {
    const db2 = createDb();
    await migrate(db2);
    const app2 = await buildApp({
      db: db2,
      gateway: new LlmGateway({ name: "broken", complete: async () => ({ text: "nope" }) }),
    });
    const res = await app2.inject({ method: "POST", url: "/characters", payload: body });
    expect(res.statusCode).toBe(502);
    expect(res.json().error.code).toBe("generation_failed");
    const rows = await db2.query("SELECT 1 FROM characters");
    expect(rows).toHaveLength(0);
    await app2.close();
    await db2.close();
  });
});
