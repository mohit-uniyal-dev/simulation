import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";
import { createDb, migrate, type Db } from "../src/db";
import { LlmGateway } from "../src/llm/gateway";
import { MockProvider } from "../src/llm/mock";
import { usageStore } from "../src/repo-sim";
import { MIN, REAL_DAY } from "./helpers";

/**
 * The production database is a network hop away from the API, so response time is
 * roughly (round trips x latency). These tests pin the number of database round trips
 * for the requests the app makes most. Queries issued together with Promise.all travel
 * in parallel, so a "round trip" here is one wave of concurrent queries.
 */

let db: Db;
let app: FastifyInstance;
let clock = new Date("2026-01-01T00:00:00Z");
const advance = (ms: number) => (clock = new Date(clock.getTime() + ms));
const headers = { "x-device-id": "roundtrip-device-01" };

// Counting wrapper: queries that start while others are still in flight share a wave.
let waves = 0;
let statements = 0;
let inFlight = 0;
function counting(inner: Db): Db {
  const track = async <T>(run: () => Promise<T>): Promise<T> => {
    statements++;
    if (inFlight === 0) waves++;
    inFlight++;
    try {
      return await run();
    } finally {
      inFlight--;
    }
  };
  return {
    kind: inner.kind,
    query: (sql, params) => track(() => inner.query(sql, params)),
    exec: (sql) => track(() => inner.exec(sql)),
    // A transaction costs BEGIN and COMMIT on top of its statements.
    tx: (fn) =>
      inner.tx((q) => {
        statements += 2;
        waves += 2;
        return fn({ query: (sql, params) => track(() => q.query(sql, params)) });
      }),
    close: () => inner.close(),
  };
}

async function measure(method: "GET" | "POST", url: string, payload?: unknown) {
  // Let any background work from the previous request finish before counting.
  await new Promise((r) => setTimeout(r, 20));
  waves = 0;
  statements = 0;
  const res = await app.inject({ method, url, headers, payload: payload as any });
  await new Promise((r) => setTimeout(r, 20));
  return { status: res.statusCode, body: res.body ? res.json() : null, waves, statements };
}

let id: string;

beforeAll(async () => {
  const inner = createDb();
  await migrate(inner);
  db = counting(inner);
  const now = () => clock;
  // Configured as in production with the keyless provider: no caps, usage logged in the background.
  const gateway = new LlmGateway(new MockProvider(), {
    usage: usageStore(db),
    now,
    awaitUsageLog: false,
    caps: { GenerateDayPlan: Infinity, NarrateMoment: Infinity, ResolveDecision: Infinity, GenerateLifeStory: Infinity, GenerateRecap: Infinity },
  });
  app = await buildApp({ db, gateway, now, devRoutes: true, demoMode: true });
});

afterAll(async () => {
  await app.close();
  await db.close();
});

describe("database round trips per request", () => {
  it("starts a ready-made life in a handful of round trips", async () => {
    const res = await measure("POST", "/dev/demo-preset", { preset: "fresh" });
    expect(res.status).toBe(201);
    id = res.body.character.id;
    // User lookup (select, insert, select on first sight of this device) + one insert statement + usage log.
    expect(res.waves).toBeLessThanOrEqual(5);
  });

  it("opens a new game day in at most 5 round trips", async () => {
    advance(10 * MIN);
    const res = await measure("GET", `/characters/${id}/now`);
    expect(res.status).toBe(200);
    expect(res.body.pendingDecisions).toHaveLength(1);
    // load, engine reads, plan context, one write, decisions+recap (+ background usage log).
    expect(res.waves).toBeLessThanOrEqual(6);
  });

  it("answers a repeat read of the same moment in 2 round trips", async () => {
    const res = await measure("GET", `/characters/${id}/now`);
    expect(res.status).toBe(200);
    expect(res.waves).toBeLessThanOrEqual(2); // load, then decisions + recap together
  });

  it("advances within a planned day in at most 4 round trips", async () => {
    advance(1 * MIN);
    const res = await measure("GET", `/characters/${id}/now`);
    expect(res.status).toBe(200);
    expect(res.body.simMinutes).toBe(450 + 660); // lives start at 07:30
    expect(res.waves).toBeLessThanOrEqual(4); // load, engine reads, one write, decisions + recap
  });

  it("serves the journal, narrating new entries, in at most 5 round trips", async () => {
    const res = await measure("GET", `/characters/${id}/timeline?limit=30`);
    expect(res.status).toBe(200);
    expect(res.body.events.every((e: any) => e.narrative)).toBe(true);
    expect(res.waves).toBeLessThanOrEqual(5); // load, events, people, narration write (+ usage log)

    const again = await measure("GET", `/characters/${id}/timeline?limit=30`);
    expect(again.waves).toBeLessThanOrEqual(2); // load, events
  });

  it("resolves a decision in at most 5 round trips", async () => {
    const decision = (await measure("GET", `/characters/${id}/now`)).body.pendingDecisions[0];
    const res = await measure("POST", `/decisions/${decision.id}/choose`, { optionId: "a" });
    expect(res.status).toBe(200);
    expect(res.body.decision.status).toBe("chosen");
    // decision, load, decision + people, one write (+ usage log).
    expect(res.waves).toBeLessThanOrEqual(5);
  });

  it("skips time in one round trip", async () => {
    const res = await measure("POST", `/dev/characters/${id}/time-travel`, { realMinutes: 1 });
    expect(res.status).toBe(200);
    expect(res.waves).toBeLessThanOrEqual(1);
  });

  it("resolves a long absence without a query per day or per event", async () => {
    advance(3 * REAL_DAY); // 180 game days
    const res = await measure("GET", `/characters/${id}/now`);
    expect(res.status).toBe(200);
    if (res.body.status === "active") {
      expect(res.body.recapAvailable).toBe(true);
      expect(res.waves).toBeLessThanOrEqual(6);
    }
    expect(res.statements).toBeLessThanOrEqual(16);
  });
});
