import { afterEach, describe, expect, it } from "vitest";
import { AI_CONTRACTS, CharacterDraftResponseSchema, HealthResponseSchema, NowResponseSchema } from "@sim/shared";
import { pgPoolConfig } from "../src/db";
import { dayPlan, lifeStory, narrate, obituary, phaseForAge, recap, resolveDecision } from "../src/llm/demoLifeStory";
import { findUnsafeText } from "../src/llm/safety";
import { MIN, characterBody, makeWorld, type World } from "./helpers";

const traits = characterBody.traits;
const npcs = [
  { id: "n1", name: "Daniel Okafor", role: "colleague", affinity: 20, summary: "" },
  { id: "n2", name: "Priya Nair", role: "friend", affinity: 70, summary: "" },
  { id: "n3", name: "Sam Rivera", role: "partner", affinity: 60, summary: "" },
  { id: "n4", name: "Victor Hale", role: "rival", affinity: -15, summary: "" },
];
const state = { needs: { energy: 80, hunger: 70, mood: 70, health: 85, social: 50 }, money: 1200 };

describe("authored life story pack", () => {
  it("tells a different, valid story at each life stage and for each career", () => {
    const occupations = new Set<string>();
    for (const age of [22, 40, 60]) {
      for (const variant of [0, 1, 2]) {
        const story = AI_CONTRACTS.GenerateLifeStory.output.parse(
          lifeStory({ name: "Maya", startAgeYears: age, traits, variant }),
        );
        occupations.add(story.facts.occupation);
        expect(story.backstory).toContain("Maya");
        expect(story.backstory.split(" ").length).toBeGreaterThan(120);
        expect(story.npcs.map((n) => n.name)).toEqual(["Daniel Okafor", "Priya Nair", "Sam Rivera", "Victor Hale"]);
        expect(findUnsafeText(story)).toBeNull();
      }
    }
    expect(occupations.size).toBe(9);
    expect(phaseForAge(22)).toBe("early");
    expect(phaseForAge(40)).toBe("mid");
    expect(phaseForAge(60)).toBe("late");
  });

  it("produces valid, distinct day plans across the three phases", () => {
    const firstNotes = new Set<string>();
    const prompts = new Set<string>();
    let highRisk = 0;
    for (const age of [25, 45, 65]) {
      for (let simDay = 0; simDay < 12; simDay++) {
        const plan = AI_CONTRACTS.GenerateDayPlan.output.parse(
          dayPlan({ name: "Maya", facts: { employer: "Northwind Studio" }, ageYears: age, simDay, npcs }),
        );
        firstNotes.add(plan.blocks.map((b) => b.note).join("|"));
        expect(plan.blocks.some((b) => b.thoughts.length > 0)).toBe(true);
        expect(plan.blocks.some((b) => b.withNpcIds.length > 0)).toBe(true);
        for (const d of plan.decisions) {
          prompts.add(d.prompt);
          if (d.options.some((o) => o.risk === "high")) highRisk++;
        }
        expect(findUnsafeText(plan)).toBeNull();
      }
    }
    expect(firstNotes.size).toBe(9); // three different days in each of three phases
    expect(prompts.size).toBeGreaterThanOrEqual(15);
    expect(highRisk).toBeGreaterThan(0);
  });

  it("has a tailored, safe consequence for every option of every crossroads", () => {
    const seen = new Set<string>();
    let withPeople = 0;
    let withFacts = 0;
    for (const age of [25, 45, 65]) {
      for (let simDay = 0; simDay < 6; simDay++) {
        const plan = dayPlan({ name: "Maya", facts: { employer: "Northwind Studio" }, ageYears: age, simDay, npcs });
        for (const decision of plan.decisions) {
          for (const option of decision.options) {
            const consequence = AI_CONTRACTS.ResolveDecision.output.parse(
              resolveDecision({ name: "Maya", state, npcs, decision, chosenOptionId: option.id }),
            );
            expect(consequence.narrative).not.toContain("life rearranged itself"); // the generic fallback
            expect(consequence.narrative.length).toBeGreaterThan(60);
            if (option.risk !== "high") expect(consequence.fatal).toBe(false);
            if (consequence.npcAffinityDeltas.length) withPeople++;
            if (Object.keys(consequence.factChanges).length) withFacts++;
            expect(findUnsafeText(consequence)).toBeNull();
            seen.add(`${decision.prompt}#${option.id}`);
          }
        }
      }
    }
    expect(seen.size).toBeGreaterThanOrEqual(35);
    expect(withPeople).toBeGreaterThan(10);
    expect(withFacts).toBeGreaterThan(0);
  });

  it("can force high-risk choices to be fatal, with a storyline death", () => {
    const plan = dayPlan({ name: "Maya", facts: { employer: "Northwind Studio" }, ageYears: 25, simDay: 1, npcs });
    const decision = plan.decisions.find((d) => d.options.some((o) => o.risk === "high"))!;
    const risky = decision.options.find((o) => o.risk === "high")!;
    process.env.MOCK_HIGH_RISK = "fatal";
    try {
      const consequence = resolveDecision({ name: "Maya", state, npcs, decision, chosenOptionId: risky.id });
      expect(consequence.fatal).toBe(true);
      expect(findUnsafeText(consequence)).toBeNull();
    } finally {
      delete process.env.MOCK_HIGH_RISK;
    }
  });

  it("writes narration, a recap and an obituary that pass their schemas", () => {
    const narration = AI_CONTRACTS.NarrateMoment.output.parse(
      narrate({ name: "Maya", events: [{ id: "e1", title: "Lunch", activityType: "eat", withNpcs: ["Sam Rivera"] }] }),
    );
    expect(narration.narratives[0]!.text).toContain("Sam");

    const away = AI_CONTRACTS.GenerateRecap.output.parse(
      recap({
        name: "Maya",
        ageYears: 45,
        fromSimDay: 10,
        toSimDay: 40,
        stateBefore: state,
        stateAfter: { needs: { ...state.needs, health: 60 }, money: 900 },
        resolvedEvents: [{ simDay: 12, title: "Decided alone: Stay home" }],
      }),
    );
    expect(away.headline).toContain("Maya");
    expect(away.highlights.length).toBeGreaterThanOrEqual(3);

    const story = lifeStory({ name: "Maya", startAgeYears: 60, traits });
    const ending = AI_CONTRACTS.GenerateObituary.output.parse(
      obituary({
        name: "Maya",
        facts: story.facts,
        ageAtDeath: 81,
        causeOfDeath: { category: "old_age", description: "Died peacefully in their sleep after a long life." },
        topEvents: [{ ageYears: 30, title: "Chose: Jump with her" }],
        npcs,
        decisionsMade: 4,
      }),
    );
    expect(ending.obituary).toContain("harbour");
    expect(ending.stats.biggestRisk).toBe("Jump with her");
    expect(findUnsafeText(ending)).toBeNull();
  });
});

describe("hosted Postgres connection settings", () => {
  const supabase = "postgresql://postgres.abc:secret@aws-0-eu-west-1.pooler.supabase.com:5432/postgres?sslmode=require";

  it("uses TLS for remote hosts and strips sslmode from the URL", () => {
    const cfg = pgPoolConfig(supabase, undefined, undefined);
    expect(cfg.ssl).toEqual({ rejectUnauthorized: false });
    expect(cfg.connectionString).not.toContain("sslmode");
    expect(cfg.connectionString).toContain("pooler.supabase.com:5432/postgres");
  });

  it("uses no TLS for localhost by default", () => {
    expect(pgPoolConfig("postgres://sim:sim@localhost:5432/sim", undefined, undefined).ssl).toBe(false);
  });

  it("honours an explicit mode", () => {
    expect(pgPoolConfig(supabase, "disable", undefined).ssl).toBe(false);
    expect(pgPoolConfig(supabase, "verify", "PEM").ssl).toEqual({ rejectUnauthorized: true, ca: "PEM" });
  });
});

describe("devices and demo presets", () => {
  let world: World;
  afterEach(async () => {
    await world?.close();
  });

  const as = (deviceId: string) => ({ "x-device-id": deviceId });
  const call = async (method: "GET" | "POST", url: string, deviceId: string, payload?: unknown) => {
    const res = await world.app.inject({ method, url, headers: as(deviceId), payload: payload as any });
    return { status: res.statusCode, body: res.body ? res.json() : null };
  };

  it("gives each device its own user and character", async () => {
    world = await makeWorld();
    const a = (await call("POST", "/auth/session", "device-aaaa-1111")).body.user;
    const b = (await call("POST", "/auth/session", "device-bbbb-2222")).body.user;
    expect(a.id).not.toBe(b.id);

    const created = await call("POST", "/characters", "device-aaaa-1111", characterBody);
    expect(created.status).toBe(201);
    const id = created.body.character.id;
    expect((await call("POST", `/characters/${id}/confirm`, "device-aaaa-1111")).status).toBe(200);

    // The other device cannot see it, and can start its own life.
    expect((await call("GET", `/characters/${id}/now`, "device-bbbb-2222")).status).toBe(403);
    expect((await call("POST", "/characters", "device-bbbb-2222", characterBody)).status).toBe(201);
  });

  it("reports demo mode in the health check", async () => {
    world = await makeWorld();
    const health = HealthResponseSchema.parse((await world.get("/health")).body);
    expect(health).toMatchObject({ ok: true, demoMode: true, timeTravel: true, llm: "mock" });
  });

  it("starts a ready-made life at each stage and replaces the previous one", async () => {
    world = await makeWorld();
    const device = "device-demo-0001";
    const ages = { fresh: 22, midlife: 40, late: 60, twilight: 70 } as const;
    let previous: string | null = null;

    for (const [preset, age] of Object.entries(ages)) {
      const res = await call("POST", "/dev/demo-preset", device, { preset, name: "Noor" });
      expect(res.status).toBe(201);
      const { character, lifeStory } = CharacterDraftResponseSchema.parse(res.body);
      expect(character.status).toBe("active");
      expect(character.startAgeYears).toBe(age);
      expect(lifeStory.backstory).toContain(`Noor is ${age}`);

      world.advance(10 * MIN);
      const now = NowResponseSchema.parse((await call("GET", `/characters/${character.id}/now`, device)).body);
      expect(now.ageYears).toBe(age);
      expect(now.simMinutes).toBe(450 + 600);
      expect(now.currentActivity?.thoughts.length).toBeGreaterThan(0);

      if (previous) expect((await call("GET", `/characters/${previous}/now`, device)).status).toBe(404);
      previous = character.id;
    }
    const rows = await world.db.query("SELECT count(*)::int AS n FROM characters");
    expect(rows[0]!.n).toBe(1);
  });

  it("rejects an unknown preset", async () => {
    world = await makeWorld();
    expect((await world.post("/dev/demo-preset", { preset: "immortal" })).status).toBe(400);
  });
});
