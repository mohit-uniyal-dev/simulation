import { afterEach, describe, expect, it } from "vitest";
import {
  AI_CONTRACTS,
  ChooseDecisionResponseSchema,
  NowResponseSchema,
  formatMoney,
  localeContext,
  packFor,
} from "@sim/shared";
import { effectFor } from "../src/engine/effects";
import { STORY_PACKS, dayPlan, lifeStory, obituary, recap, resolveDecision } from "../src/llm/demoLifeStory";
import { findUnsafeText } from "../src/llm/safety";
import { MIN, REAL_DAY, characterBody, makeWorld, mockWith, type World } from "./helpers";

let world: World | undefined;
afterEach(async () => {
  await world?.close();
  world = undefined;
});

const now = async (id: string) => NowResponseSchema.parse((await world!.get(`/characters/${id}/now`)).body);

describe("locale packs", () => {
  it("formats money for each country", () => {
    expect(formatMoney(171900, "IN")).toBe("₹1,71,900");
    expect(formatMoney(1719, "GLOBAL")).toBe("$1,719");
    expect(formatMoney(-250, "IN")).toBe("−₹250");
    expect(formatMoney(10, "ZZ")).toBe("$10"); // unknown codes use the Global pack
  });

  it("builds a prompt hook for a country with no hand-written pack", () => {
    const ctx = localeContext("BR", "Brazil");
    expect(ctx.country).toBe("Brazil");
    expect(ctx.promptHook).toContain("Brazil");
    expect(localeContext("IN").promptHook).toContain("rupees");
  });

  it("defaults a new character to India, with rupees and an Indian city", async () => {
    world = await makeWorld();
    const created = (await world!.post("/characters", characterBody)).body;
    expect(created.character.locale).toBe("IN");
    expect(["Bengaluru", "Pune", "Mumbai"]).toContain(created.lifeStory.facts.city);
    expect(created.lifeStory.backstory).toContain("Maya is 22");
    await world!.post(`/characters/${created.character.id}/confirm`);
    const state = await now(created.character.id);
    expect(state.locale).toBe("IN");
    expect(state.money).toBe(30000);
    expect(state.people).toHaveLength(5);
  });

  it("still tells the Global story when asked", async () => {
    world = await makeWorld();
    const created = (await world!.post("/characters", { ...characterBody, locale: "GLOBAL" })).body;
    expect(created.character.locale).toBe("GLOBAL");
    expect(created.lifeStory.facts.city).toBe("Harbour City");
  });

  it("prices a day in the locale's money", async () => {
    world = await makeWorld();
    const india = await world!.createActive();
    world!.advance(14 * MIN); // through a commute and a morning of work
    const spent = 30000 - (await now(india)).money;
    expect(spent).toBeGreaterThanOrEqual(60); // rupees, not single dollars
    expect(spent).toBeLessThan(1000);
  });

  it("offers India presets by default and Global on request", async () => {
    world = await makeWorld();
    const india = await world!.post("/dev/demo-preset", { preset: "midlife" });
    expect(india.body.character.locale).toBe("IN");
    // Each stage is a different person, and the player picks a woman (the default) or a man.
    expect(india.body.character.name).toBe("Meera");
    expect(india.body.character.gender).toBe("Female");
    const man = await world!.post("/dev/demo-preset", { preset: "midlife", gender: "male" });
    expect(man.body.character.name).toBe("Kabir");
    expect(man.body.character.gender).toBe("Male");
    expect(man.body.character.avatar.hair).toBe("short");
    const fresh = await world!.post("/dev/demo-preset", { preset: "fresh" });
    expect(fresh.body.character.name).toBe(packFor("IN").onboarding.nameSuggestions[0]);
    expect(fresh.body.character.gender).toBe("Female");
    expect(fresh.body.character.avatar.hair).toBe("long");
    const global = await world!.post("/dev/demo-preset", { preset: "midlife", locale: "GLOBAL" });
    expect(global.body.character.locale).toBe("GLOBAL");
    expect(global.body.lifeStory.facts.city).toBe("Harbour City");
  });
});

describe("every story pack is complete and safe", () => {
  const traits = characterBody.traits;
  const state = { needs: { energy: 80, hunger: 70, mood: 70, health: 85, social: 50 }, money: 1200 };

  for (const code of Object.keys(STORY_PACKS)) {
    it(`${code}: stories, days, crossroads, recap and obituary pass their contracts`, () => {
      const locale = localeContext(code);
      const prompts = new Set<string>();
      let highRisk = 0;
      let withEffect = 0;

      for (const age of [22, 40, 60]) {
        const story = AI_CONTRACTS.GenerateLifeStory.output.parse(lifeStory({ name: "Asha", startAgeYears: age, traits, locale }));
        expect(story.backstory).toContain(`Asha is ${age}`);
        expect(findUnsafeText(story)).toBeNull();
        const npcs = story.npcs.map((n, i) => ({ id: `n${i}`, ...n }));

        for (let simDay = 0; simDay < 12; simDay++) {
          const plan = AI_CONTRACTS.GenerateDayPlan.output.parse(
            dayPlan({ name: "Asha", facts: story.facts, ageYears: age + 1, simDay, npcs, locale }),
          );
          expect(findUnsafeText(plan)).toBeNull();
          expect(plan.notableEvents[0]!.text).toBeTruthy();
          for (const decision of plan.decisions) {
            prompts.add(decision.prompt);
            expect(decision.line!.length).toBeLessThanOrEqual(90);
            expect(decision.defaultOutcome!.narrative.length).toBeGreaterThan(40);
            if (decision.presenter.kind === "npc") expect(npcs.map((n) => n.id)).toContain(decision.presenter.npcId);
            for (const option of decision.options) {
              if (option.risk === "high") highRisk++;
              const consequence = AI_CONTRACTS.ResolveDecision.output.parse(
                resolveDecision({ name: "Asha", state, npcs, decision, chosenOptionId: option.id, locale }),
              );
              expect(consequence.narrative).not.toContain("life rearranged itself");
              if (option.risk !== "high") expect(consequence.fatal).toBe(false);
              if (consequence.statusEffect) withEffect++;
              expect(findUnsafeText(consequence)).toBeNull();
            }
          }
        }

        const away = AI_CONTRACTS.GenerateRecap.output.parse(
          recap({ name: "Asha", ageYears: age, fromSimDay: 1, toSimDay: 9, stateBefore: state, stateAfter: state, resolvedEvents: [], locale }),
        );
        expect(away.headline).toContain("Asha");
        const ending = AI_CONTRACTS.GenerateObituary.output.parse(
          obituary({
            name: "Asha",
            facts: story.facts,
            ageAtDeath: age + 5,
            causeOfDeath: { category: "illness", description: "Died after a short illness." },
            topEvents: [],
            npcs,
            decisionsMade: 2,
            locale,
          }),
        );
        expect(ending.obituary).toContain("Asha");
        expect(findUnsafeText(ending)).toBeNull();
      }
      expect(prompts.size).toBeGreaterThanOrEqual(15);
      expect(highRisk).toBeGreaterThan(0);
      if (code === "IN") expect(withEffect).toBeGreaterThan(0);
    });
  }

  it("does not bring back a dilemma faced in the last few days", () => {
    const locale = localeContext("IN");
    const story = lifeStory({ name: "Asha", startAgeYears: 22, traits, locale });
    const first = dayPlan({ name: "Asha", facts: story.facts, ageYears: 22, simDay: 0, npcs: [], locale });
    const label = first.decisions[0]!.options[0]!.label;
    const next = dayPlan({
      name: "Asha",
      facts: story.facts,
      ageYears: 22,
      simDay: 0,
      npcs: [],
      locale,
      memory: { days: [`Day 0: Chose: ${label}`] },
    });
    expect(next.decisions.flatMap((d) => d.options.map((o) => o.label))).not.toContain(label);
  });
});

describe("status effects", () => {
  it("derives an effect from what an outcome did", () => {
    const roles = { p: "partner", c: "colleague" };
    const at = (statDeltas: object, npcAffinityDeltas: { npcId: string; delta: number }[] = []) =>
      effectFor({ statDeltas, npcAffinityDeltas }, roles, 1000, "d1");
    expect(at({ health: -20 })?.kind).toBe("bandaged");
    expect(at({ health: -20 })?.untilSimMinutes).toBe(1000 + 2 * 1440);
    expect(at({ energy: -25 })?.kind).toBe("exhausted");
    expect(at({ mood: 18 })?.kind).toBe("inspired");
    expect(at({}, [{ npcId: "p", delta: -18 }])?.kind).toBe("heartbroken");
    expect(at({}, [{ npcId: "c", delta: -30 }])).toBeNull();
    expect(at({ mood: 4 })).toBeNull();
    // An outcome that names its effect wins over the rules.
    expect(effectFor({ statDeltas: { health: -30 }, statusEffect: { kind: "inspired", days: 1 } }, roles, 0, null)?.kind).toBe("inspired");
  });

  const hurt = () => ({
    narrative: "It went badly, and it will take a while to mend.",
    statDeltas: { health: -25, mood: -10 },
    npcAffinityDeltas: [],
    factChanges: {},
    healthRiskDelta: 0.05,
    fatal: false,
  });

  it("marks the character after a choice, reports it in the ripple, and clears it in time", async () => {
    world = await makeWorld(mockWith("ResolveDecision", hurt));
    const id = await world!.createActive();
    world!.advance(10 * MIN);
    const decision = (await now(id)).pendingDecisions[0]!;

    const res = ChooseDecisionResponseSchema.parse((await world!.post(`/decisions/${decision.id}/choose`, { optionId: "a" })).body);
    expect(res.ripple.effect?.kind).toBe("bandaged");
    expect(res.ripple.statDeltas.health).toBe(-25);

    const after = await now(id);
    expect(after.effects.map((e) => e.kind)).toContain("bandaged");
    expect(after.effects[0]!.untilSimMinutes).toBe(after.simMinutes + 2 * 1440);

    world!.advance(49 * MIN); // just over two game days
    expect((await now(id)).effects.map((e) => e.kind)).not.toContain("bandaged");
  });

  it("names the people whose feelings changed", async () => {
    world = await makeWorld();
    const id = await world!.createActive();
    world!.advance(10 * MIN);
    const state = await now(id);
    const decision = state.pendingDecisions[0]!;
    const res = (await world!.post(`/decisions/${decision.id}/choose`, { optionId: "a" })).body;
    const firstNames = state.people.map((p) => p.name.split(" ")[0]);
    for (const person of res.ripple.people) expect(firstNames).toContain(person.name);
  });

  it("shows exhausted whenever energy is very low", async () => {
    world = await makeWorld();
    const id = await world!.createActive();
    world!.advance(1 * MIN);
    await now(id);
    await world!.db.query(
      `UPDATE sim_states SET needs = jsonb_set(needs, '{energy}', '8') WHERE character_id = $1`,
      [id],
    );
    expect((await now(id)).effects.map((e) => e.kind)).toContain("exhausted");
  });
});

describe("crossroads on the stage", () => {
  it("gives each decision a presenter and a line to say", async () => {
    world = await makeWorld();
    const id = await world!.createActive();
    world!.advance(10 * MIN);
    const state = await now(id);
    const decision = state.pendingDecisions[0]!;
    expect(decision.line).toBeTruthy();
    expect(decision.line!.length).toBeLessThanOrEqual(120);
    if (decision.presenter.kind === "npc") {
      expect(state.people.map((p) => p.id)).toContain(decision.presenter.npcId);
    }
    expect(state.latestEntry?.title).toBeTruthy();
  });

  it("narrates a notable event in its own words, not as the activity around it", async () => {
    world = await makeWorld();
    const id = await world!.createActive();
    world!.advance(16 * MIN);
    const events = (await world!.get(`/characters/${id}/timeline?limit=50`)).body.events;
    const notable = events.find((e: any) => e.kind === "notable");
    expect(notable.activityType).toBeNull();
    expect(notable.narrative).toBeTruthy();
    const commute = events.find((e: any) => e.activityType === "commute" && e.title.startsWith("Commuting"));
    if (commute) expect(commute.title).toContain("Commuting on");
  });
});

describe("notifications and catching up", () => {
  it("queues an alert when a crossroads opens and withdraws it once answered", async () => {
    world = await makeWorld();
    const id = await world!.createActive();
    world!.advance(10 * MIN);
    const state = await now(id);
    const open = state.notifications.filter((n) => n.kind === "crossroads_open");
    expect(open).toHaveLength(1);
    expect(open[0]!.decisionId).toBe(state.pendingDecisions[0]!.id);
    expect(open[0]!.body).toBe(state.pendingDecisions[0]!.line);

    await world!.post(`/decisions/${open[0]!.decisionId}/choose`, { optionId: "b" });
    expect((await now(id)).notifications.filter((n) => n.kind === "crossroads_open")).toHaveLength(0);
  });

  it("tells the player what the character chose alone, and what it did", async () => {
    world = await makeWorld();
    const id = await world!.createActive();
    world!.advance(10 * MIN);
    const decision = (await now(id)).pendingDecisions[0]!;
    const defaultLabel = decision.options.find((o) => o.id === decision.defaultOptionId)!.label;

    world!.advance(8 * MIN); // past the expiry, nobody answered
    const state = await now(id);
    const alone = state.notifications.find((n) => n.kind === "acted_alone" && n.decisionId === decision.id)!;
    expect(alone).toBeTruthy();
    expect(alone.payload.chosenLabel).toBe(defaultLabel);
    expect(alone.payload.prompt).toBe(decision.prompt);
    expect(alone.payload.narrative!.length).toBeGreaterThan(40);
    expect(alone.payload.ripple).toBeTruthy();
    expect(alone.title).toContain("decided alone");

    // The authored outcome was applied, not the generic one.
    const row = (await world!.db.query("SELECT consequence, status FROM decisions WHERE id = $1", [decision.id]))[0]!;
    expect(row.status).toBe("expired_auto");
    expect(row.consequence.narrative).toBe(alone.payload.narrative);
    expect(row.consequence.fatal).toBe(false);

    // Dismissing it removes it; another device cannot dismiss it.
    const stranger = await world!.app.inject({
      method: "POST",
      url: "/notifications/read",
      headers: { "x-device-id": "someone-else-0001" },
      payload: { ids: [alone.id] },
    });
    expect(stranger.json().read).toBe(0);
    expect((await world!.post("/notifications/read", { ids: [alone.id] })).body.read).toBe(1);
    expect((await now(id)).notifications.find((n) => n.id === alone.id)).toBeUndefined();
  });

  it("applies relationship changes from a choice made alone", async () => {
    world = await makeWorld();
    const id = await world!.createActive();
    const before = new Map((await world!.db.query("SELECT id, affinity FROM npcs WHERE character_id = $1", [id])).map((r) => [r.id, r.affinity]));
    world!.advance(3 * REAL_DAY);
    await now(id);
    const resolved = await world!.db.query("SELECT consequence FROM decisions WHERE character_id = $1 AND status = 'expired_auto'", [id]);
    const moved = resolved.flatMap((r) => r.consequence.npcAffinityDeltas ?? []);
    if (moved.length) {
      const after = await world!.db.query("SELECT id, affinity FROM npcs WHERE character_id = $1", [id]);
      expect(after.some((r) => r.affinity !== before.get(r.id))).toBe(true);
    }
  });

  it("keeps the queue short after a long absence", async () => {
    world = await makeWorld();
    const id = await world!.createActive();
    world!.advance(10 * MIN);
    await now(id);
    world!.advance(4 * REAL_DAY); // 240 game days away
    const state = await now(id);
    if (state.status !== "active") return;
    const missed = state.notifications.filter((n) => n.kind !== "crossroads_open");
    expect(missed.length).toBeGreaterThan(0);
    expect(missed.length).toBeLessThanOrEqual(6);
    expect(state.recapAvailable).toBe(true);
    const total = (await world!.db.query("SELECT count(*)::int AS n FROM notification_events WHERE kind <> 'crossroads_open'"))[0]!.n;
    expect(total).toBeLessThanOrEqual(8);
  });

  it("registers and refreshes a push token", async () => {
    world = await makeWorld();
    const token = "ExponentPushToken[abcdefghijklmnop]";
    expect((await world!.post("/devices/push-token", { token, platform: "android" })).status).toBe(200);
    expect((await world!.post("/devices/push-token", { token, platform: "ios" })).status).toBe(200);
    const rows = await world!.db.query("SELECT platform FROM devices WHERE token = $1", [token]);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.platform).toBe("ios");
    expect((await world!.post("/devices/push-token", { token: "x", platform: "android" })).status).toBe(400);
  });
});
