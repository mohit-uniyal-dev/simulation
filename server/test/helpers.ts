import type { FastifyInstance } from "fastify";
import type { AiContractName } from "@sim/shared";
import { buildApp } from "../src/app";
import { createDb, migrate, type Db } from "../src/db";
import { LlmGateway } from "../src/llm/gateway";
import { MockProvider } from "../src/llm/mock";
import type { LlmProvider } from "../src/llm/provider";
import { usageStore } from "../src/repo-sim";

export const MIN = 60_000;
export const REAL_DAY = 24 * 60 * MIN;

export const characterBody = {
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

export interface World {
  app: FastifyInstance;
  db: Db;
  /** Moves real time forward. */
  advance(ms: number): void;
  get(url: string): Promise<{ status: number; body: any }>;
  post(url: string, payload?: unknown): Promise<{ status: number; body: any }>;
  /** Creates and confirms a character. Returns its id. */
  createActive(overrides?: Record<string, unknown>): Promise<string>;
  /** Number of provider calls logged for a contract. */
  calls(contract: AiContractName): Promise<number>;
  totalCost(): Promise<number>;
  close(): Promise<void>;
}

/** A full server on in-memory Postgres with a controllable clock and the mock LLM. */
export async function makeWorld(provider: LlmProvider = new MockProvider()): Promise<World> {
  const db = createDb();
  await migrate(db);
  let clock = new Date("2026-01-01T00:00:00Z");
  const now = () => clock;
  const gateway = new LlmGateway(provider, { usage: usageStore(db), now });
  const app = await buildApp({ db, gateway, now, devRoutes: true, demoMode: true });

  const send = async (method: "GET" | "POST", url: string, payload?: unknown) => {
    const res = await app.inject({ method, url, payload: payload as any });
    return { status: res.statusCode, body: res.body ? res.json() : null };
  };

  const world: World = {
    app,
    db,
    advance: (ms) => {
      clock = new Date(clock.getTime() + ms);
    },
    get: (url) => send("GET", url),
    post: (url, payload) => send("POST", url, payload),
    async createActive(overrides = {}) {
      const created = await world.post("/characters", { ...characterBody, ...overrides });
      if (created.status !== 201) throw new Error(`create failed: ${JSON.stringify(created.body)}`);
      const id = created.body.character.id as string;
      const confirmed = await world.post(`/characters/${id}/confirm`);
      if (confirmed.status !== 200) throw new Error(`confirm failed: ${JSON.stringify(confirmed.body)}`);
      return id;
    },
    async calls(contract) {
      const rows = await db.query("SELECT count(*)::int AS n FROM llm_calls WHERE contract = $1", [contract]);
      return rows[0]!.n;
    },
    async totalCost() {
      const rows = await db.query("SELECT coalesce(sum(cost_usd), 0)::float8 AS c FROM llm_calls");
      return Number(rows[0]!.c);
    },
    async close() {
      await app.close();
      await db.close();
    },
  };
  return world;
}

/** The mock provider, with one contract's reply replaced. */
export function mockWith(contract: AiContractName, reply: (input: any) => unknown): LlmProvider {
  const mock = new MockProvider();
  return {
    name: "mock",
    complete: (req) =>
      req.contract === contract
        ? Promise.resolve({ text: JSON.stringify(reply(req.input)) })
        : mock.complete(req),
  };
}
