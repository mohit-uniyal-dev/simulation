import { afterEach, describe, expect, it } from "vitest";
import {
  NowResponseSchema,
  ObituaryResponseSchema,
  RecapResponseSchema,
  TimelineResponseSchema,
} from "@sim/shared";
import { LlmGateway } from "../src/llm/gateway";
import { MockProvider } from "../src/llm/mock";
import { findUnsafeText } from "../src/llm/safety";
import { characterBody, MIN, REAL_DAY, makeWorld, mockWith, type World } from "./helpers";

let world: World;
afterEach(async () => {
  await world?.close();
});

describe("lazy simulation and day plans", () => {
  it("generates one plan on first open and records the day so far", async () => {
    world = await makeWorld();
    const id = await world.createActive();
    world.advance(2.5 * MIN); // 10:00 on day 0: the life began at 07:30

    const now = NowResponseSchema.parse((await world.get(`/characters/${id}/now`)).body);
    expect(now.simMinutes).toBe(600);
    expect(now.currentActivity?.type).toBe("work");
    expect(await world.calls("GenerateDayPlan")).toBe(1);
    expect(now.pendingDecisions).toHaveLength(1);

    const timeline = TimelineResponseSchema.parse((await world.get(`/characters/${id}/timeline`)).body);
    expect(timeline.events.length).toBeGreaterThanOrEqual(2); // the morning so far, from 07:30
    expect(timeline.events[0]!.simMinutes).toBeLessThanOrEqual(600);
    expect(timeline.events.every((e) => e.narrative)).toBe(true);

    // Reading again in the same game day costs nothing more.
    await world.get(`/characters/${id}/now`);
    await world.get(`/characters/${id}/timeline`);
    expect(await world.calls("GenerateDayPlan")).toBe(1);
    expect(await world.calls("NarrateMoment")).toBe(1);
  });

  // A life can end by accident on any day (about 1% over this stretch for a daring character), so this
  // one is careful, and the test is retried rather than failing on a death that is working as designed.
  it("makes no plan calls for skipped days and offers a recap", { retry: 3 }, async () => {
    world = await makeWorld();
    const id = await world.createActive({ traits: { ...characterBody.traits, riskTolerance: 1 } });
    world.advance(10 * MIN);
    await world.get(`/characters/${id}/now`);

    world.advance(2 * REAL_DAY); // 120 game days later
    const now = NowResponseSchema.parse((await world.get(`/characters/${id}/now`)).body);
    expect(now.status).toBe("active");
    expect(now.simDay).toBe(120);
    expect(now.ageYears).toBe(26);
    expect(await world.calls("GenerateDayPlan")).toBe(2);
    const plans = await world.db.query("SELECT sim_day FROM day_plans ORDER BY sim_day");
    expect(plans.map((p) => p.sim_day)).toEqual([0, 120]);
    expect(now.recapAvailable).toBe(true);

    const res = await world.get(`/characters/${id}/recap`);
    expect(res.status).toBe(200);
    const recap = RecapResponseSchema.parse(res.body);
    expect(recap.highlights.length).toBeGreaterThanOrEqual(3);
    expect(recap.highlights.length).toBeLessThanOrEqual(5);
    expect(recap.fromSimDay).toBe(0);
    expect(recap.toSimDay).toBe(119);

    expect((await world.get(`/characters/${id}/recap`)).status).toBe(204);
    expect((await world.get(`/characters/${id}/now`)).body.recapAvailable).toBe(false);
    const memories = await world.db.query("SELECT 1 FROM memories WHERE level = 'week'");
    expect(memories.length).toBeGreaterThanOrEqual(1);
  });

  it("does not offer a recap after a short absence", async () => {
    world = await makeWorld();
    const id = await world.createActive();
    world.advance(10 * MIN);
    await world.get(`/characters/${id}/now`);
    world.advance(30 * MIN); // into the next game day only
    const now = (await world.get(`/characters/${id}/now`)).body;
    expect(now.recapAvailable).toBe(false);
  });

  it("caps generated plans at 4 per real day and falls back to the routine", async () => {
    world = await makeWorld();
    const id = await world.createActive();
    for (let open = 0; open < 7; open++) {
      world.advance(60 * MIN); // each open lands in a new game day
      await world.get(`/characters/${id}/now`);
    }
    expect(await world.calls("GenerateDayPlan")).toBe(4);
    const plans = await world.db.query("SELECT source FROM day_plans ORDER BY sim_day");
    expect(plans.filter((p) => p.source === "llm")).toHaveLength(4);
    expect(plans.filter((p) => p.source === "template")).toHaveLength(3);
    // A template day still carries one crossroads.
    expect((await world.get(`/characters/${id}/now`)).body.pendingDecisions.length).toBeGreaterThanOrEqual(1);

    // The cap is a rolling 24 hours: the next real day gets generated plans again.
    world.advance(REAL_DAY);
    await world.get(`/characters/${id}/now`);
    expect(await world.calls("GenerateDayPlan")).toBe(5);
  });

  it("falls back to the routine when the model output is invalid", async () => {
    world = await makeWorld(mockWith("GenerateDayPlan", () => ({ blocks: [] })));
    const id = await world.createActive();
    world.advance(10 * MIN);
    const now = (await world.get(`/characters/${id}/now`)).body;
    expect(now.currentActivity.type).toBe("work");
    const plans = await world.db.query("SELECT source FROM day_plans");
    expect(plans[0]!.source).toBe("template");
  });
});

describe("decisions", () => {
  it("applies a chosen option and closes the decision", async () => {
    world = await makeWorld();
    const id = await world.createActive();
    world.advance(10 * MIN);
    const before = (await world.get(`/characters/${id}/now`)).body;
    const decision = before.pendingDecisions[0];

    const res = await world.post(`/decisions/${decision.id}/choose`, { optionId: "a" });
    expect(res.status).toBe(200);
    expect(res.body.decision.status).toBe("chosen");
    expect(res.body.decision.chosenOptionId).toBe("a");
    expect(res.body.state.needs.mood).not.toBe(before.needs.mood);
    const moneyDelta = res.body.consequence.statDeltas.money;
    expect(moneyDelta).toBeGreaterThan(0);
    expect(res.body.state.money).toBe(before.money + moneyDelta);
    expect(await world.calls("ResolveDecision")).toBe(1);

    const timeline = (await world.get(`/characters/${id}/timeline`)).body;
    expect(timeline.events[0].kind).toBe("decision_result");
    expect(timeline.events[0].narrative).toBe(res.body.consequence.narrative);

    const again = await world.post(`/decisions/${decision.id}/choose`, { optionId: "b" });
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe("decision_expired");
    expect((await world.get(`/characters/${id}/decisions`)).body.decisions).toHaveLength(0);
  });

  it("rejects an unknown option", async () => {
    world = await makeWorld();
    const id = await world.createActive();
    world.advance(10 * MIN);
    const decision = (await world.get(`/characters/${id}/now`)).body.pendingDecisions[0];
    const res = await world.post(`/decisions/${decision.id}/choose`, { optionId: "zzz" });
    expect(res.status).toBe(400);
  });

  it("resolves an expired decision to the default option without an LLM call", async () => {
    world = await makeWorld();
    const id = await world.createActive();
    world.advance(10 * MIN);
    const decision = (await world.get(`/characters/${id}/now`)).body.pendingDecisions[0];

    world.advance(7 * MIN); // past the 6 game-hour expiry
    await world.get(`/characters/${id}/now`);
    const rows = await world.db.query("SELECT * FROM decisions WHERE id = $1", [decision.id]);
    expect(rows[0]!.status).toBe("expired_auto");
    expect(rows[0]!.chosen_option_id).toBe(decision.defaultOptionId);
    expect(rows[0]!.consequence.fatal).toBe(false);
    expect(await world.calls("ResolveDecision")).toBe(0);

    const late = await world.post(`/decisions/${decision.id}/choose`, { optionId: "a" });
    expect(late.status).toBe(409);
    expect(late.body.error.code).toBe("decision_expired");
  });

  const fatalReply = () => ({
    narrative: "The jump went wrong on the rocks below.",
    statDeltas: { health: -30 },
    npcAffinityDeltas: [],
    factChanges: {},
    healthRiskDelta: 0.2,
    fatal: true,
  });

  it("ends the life when a high-risk choice turns out fatal", async () => {
    world = await makeWorld(mockWith("ResolveDecision", fatalReply));
    const id = await world.createActive();
    // The first morning's crossroads is always a gentle one, so the dangerous one comes on a later day.
    let risky: any;
    for (let day = 0; day < 8 && !risky; day++) {
      world.advance(day === 0 ? 11.6 * MIN : 24 * MIN); // 19:06 each evening; morning ones are still open
      const pending = (await world.get(`/characters/${id}/now`)).body.pendingDecisions;
      risky = pending.find((d: any) => d.options.some((o: any) => o.risk === "high"));
    }
    const option = risky.options.find((o: any) => o.risk === "high");

    const res = await world.post(`/decisions/${risky.id}/choose`, { optionId: option.id });
    expect(res.status).toBe(200);
    expect(res.body.consequence.fatal).toBe(true);

    const now = (await world.get(`/characters/${id}/now`)).body;
    expect(now.status).toBe("deceased");
    expect(now.currentActivity).toBeNull();
    const obituary = ObituaryResponseSchema.parse((await world.get(`/characters/${id}/obituary`)).body);
    expect(obituary.causeOfDeath.category).toBe("risky_decision");
    expect(obituary.ageAtDeath).toBe(22);
  });

  it("never lets a low-risk choice be fatal, whatever the model says", async () => {
    world = await makeWorld(mockWith("ResolveDecision", fatalReply));
    const id = await world.createActive();
    world.advance(10 * MIN);
    const decision = (await world.get(`/characters/${id}/now`)).body.pendingDecisions[0];
    const safe = decision.options.find((o: any) => o.risk === "low");
    const res = await world.post(`/decisions/${decision.id}/choose`, { optionId: safe.id });
    expect(res.status).toBe(200);
    expect(res.body.consequence.fatal).toBe(false);
    expect((await world.get(`/characters/${id}/now`)).body.status).toBe("active");
  });
});

describe("death and obituary", () => {
  it("lets an old character die of old age while away, then freezes the record", async () => {
    world = await makeWorld();
    const id = await world.createActive({ startAgeYears: 70 });
    world.advance(10 * MIN);
    await world.get(`/characters/${id}/now`);
    expect(await world.calls("GenerateDayPlan")).toBe(1);

    world.advance(12 * REAL_DAY); // 28 game years: past the age cap of 95
    const now = NowResponseSchema.parse((await world.get(`/characters/${id}/now`)).body);
    expect(now.status).toBe("deceased");
    expect(now.pendingDecisions).toHaveLength(0);
    expect(now.ageYears).toBeLessThanOrEqual(95);
    // No plan was generated for days the character never reached.
    expect(await world.calls("GenerateDayPlan")).toBe(1);

    const character = (await world.db.query("SELECT * FROM characters WHERE id = $1", [id]))[0]!;
    expect(character.cause_of_death.category).toMatch(/old_age|illness|accident/);
    expect(character.died_at_sim_minutes).toBe(now.simMinutes);

    // Nothing more happens after death, however much time passes.
    const eventsBefore = (await world.db.query("SELECT count(*)::int AS n FROM events"))[0]!.n;
    world.advance(5 * REAL_DAY);
    const later = (await world.get(`/characters/${id}/now`)).body;
    expect(later.simMinutes).toBe(now.simMinutes);
    expect((await world.db.query("SELECT count(*)::int AS n FROM events"))[0]!.n).toBe(eventsBefore);
    const last = (await world.get(`/characters/${id}/timeline?limit=1`)).body.events[0];
    expect(last.kind).toBe("death");

    // The obituary is generated once and then served from storage.
    const first = ObituaryResponseSchema.parse((await world.get(`/characters/${id}/obituary`)).body);
    expect(first.endingSummary.obituary).toContain("Maya");
    expect(first.ageAtDeath).toBe(now.ageYears);
    const second = (await world.get(`/characters/${id}/obituary`)).body;
    expect(second).toEqual(first);
    expect(await world.calls("GenerateObituary")).toBe(1);

    // Writes are refused; a new life can begin.
    const pause = await world.post(`/characters/${id}/pause`);
    expect(pause.status).toBe(409);
    expect(pause.body.error.code).toBe("character_deceased");
    const next = await world.createActive();
    expect(next).not.toBe(id);
  });

  it("refuses an obituary for a living character", async () => {
    world = await makeWorld();
    const id = await world.createActive();
    expect((await world.get(`/characters/${id}/obituary`)).status).toBe(400);
  });

  it("uses a template obituary when the model is unavailable", async () => {
    world = await makeWorld(mockWith("GenerateObituary", () => ({ nope: true })));
    const id = await world.createActive({ startAgeYears: 70 });
    world.advance(12 * REAL_DAY);
    const res = await world.get(`/characters/${id}/obituary`);
    expect(res.status).toBe(200);
    expect(ObituaryResponseSchema.parse(res.body).endingSummary.headline).toContain("Maya");
  });
});

describe("character lookup", () => {
  it("returns the character and its story", async () => {
    world = await makeWorld();
    const id = await world.createActive();
    const res = await world.get(`/characters/${id}`);
    expect(res.status).toBe(200);
    expect(res.body.character.status).toBe("active");
    expect(res.body.lifeStory.facts.city).toBeTruthy();
  });
});

describe("re-roll", () => {
  it("replaces the story of a draft up to the limit, then refuses", async () => {
    world = await makeWorld();
    const { characterBody } = await import("./helpers");
    const created = (await world.post("/characters", characterBody)).body;
    const id = created.character.id;

    const first = await world.post(`/characters/${id}/reroll`);
    expect(first.status).toBe(200);
    expect(first.body.rerollsLeft).toBe(1);
    expect(first.body.lifeStory.facts.occupation).not.toBe(created.lifeStory.facts.occupation);
    const npcs = await world.db.query("SELECT 1 FROM npcs WHERE character_id = $1", [id]);
    expect(npcs).toHaveLength(5);

    expect((await world.post(`/characters/${id}/reroll`)).body.rerollsLeft).toBe(0);
    const third = await world.post(`/characters/${id}/reroll`);
    expect(third.status).toBe(409);
    expect(third.body.error.code).toBe("reroll_limit");

    expect((await world.post(`/characters/${id}/confirm`)).status).toBe(200);
    expect((await world.post(`/characters/${id}/reroll`)).status).toBe(400);
  });
});

describe("ending a life early", () => {
  it("abandons the active character and lets a fresh life start cleanly", async () => {
    world = await makeWorld();
    const id = await world.createActive();
    world.advance(5 * MIN);
    expect((await world.post("/characters", characterBody)).status).toBe(409);

    const ended = await world.post(`/characters/${id}/abandon`);
    expect(ended.status).toBe(200);
    expect(ended.body.character.status).toBe("abandoned");
    expect((await world.post("/auth/session")).body.user.activeCharacterId).toBeNull();

    // The old story is kept but it no longer runs or takes controls.
    world.advance(600 * MIN);
    const old = (await world.get(`/characters/${id}/now`)).body;
    expect(old.status).toBe("abandoned");
    expect(old.simMinutes).toBe(450 + 300); // frozen where it was left: 5 real minutes after a 07:30 start
    expect((await world.post(`/characters/${id}/pause`)).status).toBe(400);
    // Asking twice changes nothing.
    expect((await world.post(`/characters/${id}/abandon`)).body.character.status).toBe("abandoned");

    const next = await world.post("/characters", { ...characterBody, name: "Noor" });
    expect(next.status).toBe(201);
    expect((await world.post(`/characters/${next.body.character.id}/confirm`)).status).toBe(200);
    expect((await world.post("/auth/session")).body.user.activeCharacterId).toBe(next.body.character.id);
    // Abandoning the old life again must not detach the new one.
    await world.post(`/characters/${id}/abandon`);
    expect((await world.post("/auth/session")).body.user.activeCharacterId).toBe(next.body.character.id);
  });

  it("can drop a draft, and refuses someone else's character", async () => {
    world = await makeWorld();
    const draft = (await world.post("/characters", characterBody)).body.character.id;
    expect((await world.post(`/characters/${draft}/abandon`)).body.character.status).toBe("abandoned");
    expect((await world.post(`/characters/${draft}/confirm`)).status).toBe(400);
    expect((await world.post("/characters/3f0c1a52-8f0e-4c53-9d0a-6f1f5f0c2b11/abandon")).status).toBe(404);
  });
});

describe("pause and resume", () => {
  it("freezes the clock while paused", async () => {
    world = await makeWorld();
    const id = await world.createActive();
    world.advance(5 * MIN);
    expect((await world.post(`/characters/${id}/pause`)).body.character.status).toBe("paused");

    world.advance(3 * REAL_DAY);
    const paused = (await world.get(`/characters/${id}/now`)).body;
    expect(paused.status).toBe("paused");
    expect(paused.simMinutes).toBe(450 + 300);

    expect((await world.post(`/characters/${id}/resume`)).body.character.status).toBe("active");
    world.advance(1 * MIN);
    const resumed = (await world.get(`/characters/${id}/now`)).body;
    expect(resumed.simMinutes).toBe(450 + 360);
    expect(resumed.recapAvailable).toBe(false);
  });

  it("rejects resuming a character that is not paused", async () => {
    world = await makeWorld();
    const id = await world.createActive();
    expect((await world.post(`/characters/${id}/resume`)).status).toBe(400);
  });
});

describe("dev time travel", () => {
  it("shifts the simulation as if real time had passed", async () => {
    world = await makeWorld();
    const id = await world.createActive();
    const res = await world.post(`/dev/characters/${id}/time-travel`, { realMinutes: 48 });
    expect(res.status).toBe(200);
    expect((await world.get(`/characters/${id}/now`)).body.simDay).toBe(2);
  });
});

describe("content safety", () => {
  it("passes 50 generated plans and 50 consequences through the self-harm filter", async () => {
    world = await makeWorld();
    const gateway = new LlmGateway(new MockProvider());
    const facts = {
      occupation: "Designer",
      employer: "Northwind Studio",
      home: "A flat",
      city: "Harbour City",
      routines: [],
      goals: ["Get promoted"],
      fears: [],
    };
    const traits = { ...(await import("./helpers")).characterBody.traits };
    const state = { needs: { energy: 80, hunger: 70, mood: 70, health: 85, social: 40 }, money: 1000 };

    for (let simDay = 0; simDay < 50; simDay++) {
      const plan = await gateway.call("GenerateDayPlan", {
        facts,
        traits,
        ageYears: 30,
        simDay,
        state,
        npcs: [],
        memory: { chapter: "", weeks: [], days: [] },
        allowedActivityTypes: [],
        allowedSceneKeys: [],
      });
      expect(findUnsafeText(plan)).toBeNull();
      for (const decision of plan.decisions.slice(0, 1)) {
        const option = decision.options[simDay % decision.options.length]!;
        const consequence = await gateway.call("ResolveDecision", {
          facts,
          traits,
          state,
          decision: { prompt: decision.prompt, options: decision.options },
          chosenOptionId: option.id,
        });
        expect(findUnsafeText(consequence)).toBeNull();
      }
    }
  });
});
