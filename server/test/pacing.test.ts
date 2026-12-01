import { afterEach, describe, expect, it } from "vitest";
import {
  LIFE_STARTS_AT_MINUTES,
  NowResponseSchema,
  PROFESSIONS,
  PROFESSION_INFO,
  SIM_MINUTES_PER_DAY,
  localeContext,
  monthlyBudget,
  nudgeFor,
  nudgePrice,
  nudgeSummary,
  paydayTitle,
  professionContext,
  type PlanBlock,
} from "@sim/shared";
import { advance, type EngineState } from "../src/engine/engine";
import { isLoanDecision, loanDecision, loanOutcome } from "../src/engine/loan";
import { STORY_PACKS, dayPlan, lifeStory, resolveDecision } from "../src/llm/demoLifeStory";
import { MIN, REAL_DAY, characterBody, makeWorld, type World } from "./helpers";

let world: World | undefined;
afterEach(async () => {
  await world?.close();
  world = undefined;
});

const now = async (id: string) => NowResponseSchema.parse((await world!.get(`/characters/${id}/now`)).body);
const DAY = SIM_MINUTES_PER_DAY;

describe("the first morning", () => {
  it("opens a new life awake at 07:30, with a gentle crossroads inside the first two hours", async () => {
    world = await makeWorld();
    const id = await world.createActive();
    const first = await now(id);
    expect(first.simMinutes).toBe(LIFE_STARTS_AT_MINUTES);
    expect(first.simDay).toBe(0);
    expect(first.currentActivity?.type).not.toBe("sleep");
    expect(first.money).toBe(30000); // nothing was spent in a night that never happened
    expect(first.pendingDecisions).toHaveLength(0);

    world.advance(1.5 * MIN); // 09:00
    const soon = await now(id);
    expect(soon.pendingDecisions).toHaveLength(1);
    expect(soon.pendingDecisions[0]!.createdAtSimMinutes).toBeLessThanOrEqual(LIFE_STARTS_AT_MINUTES + 120);
    expect(soon.pendingDecisions[0]!.options.every((o) => o.risk !== "high")).toBe(true);
  });

  it("starts ready-made lives the same way", async () => {
    world = await makeWorld();
    const made = (await world.post("/dev/demo-preset", { preset: "fresh", profession: "student" })).body.character;
    const first = await now(made.id);
    expect(first.simMinutes).toBe(LIFE_STARTS_AT_MINUTES);
    expect(first.currentActivity?.type).not.toBe("sleep");
  });
});

describe("dilemmas", () => {
  const traits = characterBody.traits;

  it("offers one a day and never the same one twice inside a week", () => {
    const locale = localeContext("IN");
    for (const key of PROFESSIONS) {
      const profession = professionContext(key);
      const age = PROFESSION_INFO[key].startAgeYears;
      const story = lifeStory({ name: "Asha", startAgeYears: age, traits, locale, profession });
      const pool = key === "designer" ? STORY_PACKS.IN!.crossroads.early : STORY_PACKS.IN!.careers![key]!.crossroads!;
      expect(pool.length).toBeGreaterThanOrEqual(6);

      // What the service would remember: the option taken alone, for the last seven days.
      const history: { day: number; prompt: string; label: string }[] = [];
      for (let simDay = 0; simDay < 30; simDay++) {
        const recentChoices = history.filter((h) => h.day >= simDay - 7).map((h) => h.label);
        const plan = dayPlan({ name: "Asha", facts: story.facts, ageYears: age, simDay, npcs: [], locale, profession, memory: { recentChoices } });
        expect(plan.decisions).toHaveLength(1);
        const d = plan.decisions[0]!;
        const lastSeen = history.filter((h) => h.prompt === d.prompt).at(-1);
        if (lastSeen) expect(simDay - lastSeen.day).toBeGreaterThanOrEqual(5);
        history.push({ day: simDay, prompt: d.prompt, label: d.options.find((o) => o.id === d.defaultOptionId)!.label });
      }
      // A month away sees the whole pool, not the same two or three.
      expect(new Set(history.map((h) => h.prompt)).size).toBe(pool.length);
    }
  });

  it("starts the first day with something light, about an hour in", () => {
    const locale = localeContext("IN");
    for (const key of PROFESSIONS) {
      const profession = professionContext(key);
      const story = lifeStory({ name: "Asha", startAgeYears: PROFESSION_INFO[key].startAgeYears, traits, locale, profession });
      const first = dayPlan({ name: "Asha", facts: story.facts, ageYears: 22, simDay: 0, npcs: [], locale, profession }).decisions[0]!;
      expect(first.atMin).toBeGreaterThan(LIFE_STARTS_AT_MINUTES);
      expect(first.atMin).toBeLessThanOrEqual(LIFE_STARTS_AT_MINUTES + 120);
      expect(first.options.every((o) => o.risk !== "high")).toBe(true);
    }
  });
});

const block = (startMin: number, endMin: number, activityType: PlanBlock["activityType"], sceneKey: PlanBlock["sceneKey"]): PlanBlock => ({
  startMin,
  endMin,
  activityType,
  sceneKey,
  location: "somewhere",
  withNpcIds: [],
  note: "",
  thoughts: [],
});
const weekday: PlanBlock[] = [
  block(0, 420, "sleep", "home_bedroom_sleep"),
  block(420, 480, "eat", "home_kitchen_eat"),
  block(480, 540, "commute", "commute_transit"),
  block(540, 780, "work", "office_desk_work"),
  block(780, 825, "eat", "cafe_social"),
  block(825, 1080, "work", "office_desk_work"),
  block(1080, 1140, "commute", "commute_transit"),
  block(1140, 1200, "eat", "restaurant_eat"),
  block(1200, 1320, "leisure", "home_living_leisure"),
  block(1320, 1440, "sleep", "home_bedroom_sleep"),
];
const state = (money: number, over: Partial<EngineState> = {}): EngineState => ({
  lastAdvancedSimMinutes: 0,
  needs: { energy: 80, hunger: 70, mood: 70, health: 85, social: 45 },
  money,
  healthRisk: 0,
  lowNeedsStreakDays: 0,
  currentActivity: null,
  effects: [],
  ...over,
});
const run = (target: number, start: EngineState, over: Partial<Parameters<typeof advance>[0]> = {}) =>
  advance({ characterId: "debt", name: "Asha", startAgeYears: 22, riskTolerance: 1, state: start, target, routine: weekday, plans: new Map(), scheduled: [], locale: "IN", profession: "designer", ...over });

describe("debt", () => {
  it("stops paying for fares and meals out at zero, and it shows in how they feel", () => {
    const flush = run(DAY, state(30000));
    const broke = run(DAY, state(0));
    expect(broke.state.money).toBe(0); // nothing to spend, so nothing spent
    expect(flush.state.money).toBeLessThan(30000);
    expect(broke.state.needs.mood).toBeLessThan(flush.state.needs.mood - 8);
    expect(broke.state.needs.energy).toBeLessThan(flush.state.needs.energy);
    expect(broke.state.needs.hunger).toBeLessThan(flush.state.needs.hunger);
    expect(broke.state.debtDays).toBe(1);
    expect(flush.state.debtDays).toBe(0);
    expect(run(3 * DAY, state(-400)).state.debtDays).toBe(3);
    // Money coming in ends the count.
    expect(run(2 * DAY, { ...run(DAY, state(0)).state, money: 5000 }).state.debtDays).toBe(0);
  });

  it("writes the loan crossroads with an outcome for every option", () => {
    const family = { id: "n1", name: "Maa" };
    const d = loanDecision("Asha", -1200, "IN", family, 600);
    expect(isLoanDecision(d.options)).toBe(true);
    expect(d.prompt).toContain("₹1,200 overdrawn");
    expect(d.presenter).toEqual({ kind: "npc", npcId: "n1" });
    expect(d.line.length).toBeLessThanOrEqual(90);
    expect(d.defaultOutcome.statDeltas.money).toBe(15000);
    expect(loanOutcome("a", "Asha", "IN", family).statDeltas.money).toBe(15000);
    expect(loanOutcome("b", "Asha", "IN", family).statDeltas.money).toBe(9000);
    expect(loanOutcome("c", "Asha", "IN", family).statDeltas.money).toBeUndefined();
    expect(loanOutcome("a", "Asha", "GLOBAL", null).statDeltas.money).toBe(600);
    expect(loanDecision("Asha", 0, "GLOBAL", null, 600).presenter).toEqual({ kind: "phone" });
    // The keyless provider resolves it the same way when the player chooses.
    const chosen = resolveDecision({ name: "Asha", state: { needs: { energy: 50 }, money: -1200 }, npcs: [{ id: "n1", name: "Maa", role: "family" }], decision: d, chosenOptionId: "b", locale: localeContext("IN") });
    expect(chosen.statDeltas.money).toBe(9000);
    expect(chosen.fatal).toBe(false);
  });

  it("raises the call from home after two days with nothing in the bank, and the loan clears it", async () => {
    world = await makeWorld();
    const id = await world.createActive();
    await now(id);
    expect((await world.post(`/dev/characters/${id}/money`, { money: -800 })).status).toBe(200);

    world.advance(2 * 24 * MIN + 2 * MIN); // two full days in the red, then the third morning
    const third = await now(id);
    expect(third.money).toBe(-800); // nothing was charged while there was nothing to pay with
    expect(third.lowCash).toBe(true);
    const loan = third.pendingDecisions.find((d) => isLoanDecision(d.options));
    expect(loan).toBeDefined();
    expect(third.pendingDecisions).toHaveLength(1);
    expect(loan!.line).toContain("sending it now");
    expect(third.people.find((p) => p.id === loan!.presenter.npcId)?.name).toBe("Maa");

    const res = await world.post(`/decisions/${loan!.id}/choose`, { optionId: "a" });
    expect(res.status).toBe(200);
    expect(res.body.consequence.statDeltas.money).toBe(15000);
    expect(res.body.state.money).toBe(14200);
    expect((await now(id)).lowCash).toBe(false);
  });
});

const b59 = (key: string) => monthlyBudget(key, "IN", 70).pay;

describe("retirement", () => {
  it("pays a modest pension from 60 against bills that are a little more", () => {
    for (const key of PROFESSIONS) {
      for (const age of [60, 70, 85]) {
        const b = monthlyBudget(key, "IN", age);
        expect(b.payLabel).toBe("pension");
        expect(b.pay).toBeGreaterThanOrEqual(12000);
        expect(b.pay).toBeLessThanOrEqual(18000);
        expect(b.rent).toBeGreaterThanOrEqual(7000);
        expect(b.rent).toBeLessThanOrEqual(20000);
      }
      // Still on working pay the year before.
      expect(monthlyBudget(key, "IN", 59).payLabel).not.toBe("pension");
      expect(monthlyBudget(key, "IN", 59).pay).toBeGreaterThan(b59(key));
    }
    expect(monthlyBudget("doctor", "IN", 70).pay).toBe(18000);
    expect(monthlyBudget("designer", "IN", 70)).toMatchObject({ pay: 12000, rent: 15000 });
    expect(monthlyBudget("designer", "GLOBAL", 70)).toMatchObject({ pay: 480, rent: 600 });
    expect(paydayTitle(monthlyBudget("designer", "IN", 70), "IN")).toBe("Pension day: ₹12,000 pension in, ₹15,000 bills and medicines out");
  });

  it("lets a retiree's savings drift down instead of piling up", () => {
    // Two months: two pensions in, two lots of bills out, sixty days of fares and coffee.
    const retired = run(60 * DAY, state(525000), { startAgeYears: 70 });
    expect(retired.state.money).toBeLessThan(525000);
    expect(retired.state.money).toBeGreaterThan(460000);
    expect(retired.events.filter((e) => e.title.startsWith("Pension day"))).toHaveLength(2);
    const working = run(60 * DAY, state(525000), { startAgeYears: 50 });
    expect(working.state.money).toBeGreaterThan(525000);
  });
});

describe("need nudges", () => {
  it("offers the paid nudge when there is money and the free one when there is not", () => {
    const chai = nudgeFor("energy", 30000, "IN");
    expect(chai.key).toBe("chai_snack");
    expect(nudgePrice(chai, "IN")).toBe(40);
    expect(nudgeSummary(chai, "IN")).toBe("−₹40, +18 Energy, +6 Hunger");
    const nap = nudgeFor("energy", 20, "IN");
    expect(nap.key).toBe("power_nap");
    expect(nudgeSummary(nap, "IN")).toBe("+20 Energy");
    expect(nudgeSummary(nudgeFor("social", 0, "IN"), "IN")).toBe("+14 Social, +3 Mood");
    expect(nudgePrice(nudgeFor("hunger", 500, "GLOBAL"), "GLOBAL")).toBe(3);
  });

  it("does the nudge, writes it in the diary, and makes the player wait before the next", async () => {
    world = await makeWorld();
    const id = await world.createActive(); // sociability 2: social starts at 50
    const before = await now(id);
    expect(before.needs.social).toBeLessThan(60);
    expect((await world.post(`/characters/${id}/nudges`, { need: "energy" })).status).toBe(400); // energy is fine

    const res = await world.post(`/characters/${id}/nudges`, { need: "social" });
    expect(res.status).toBe(201);
    expect(res.body.statDeltas.social).toBe(14);
    expect(res.body.needs.social).toBeCloseTo(before.needs.social + 14, 1);
    expect(res.body.money).toBe(before.money);
    expect(res.body.event.title).toBe("Texted a friend, who wrote straight back");
    expect(res.body.readyAtSimMinutes).toBe(before.simMinutes + 240);
    const after = await now(id);
    expect(after.needs.social).toBeCloseTo(before.needs.social + 14, 1);
    expect(after.latestEntry?.title).toBe("Texted a friend, who wrote straight back");

    // Straight away again: no.
    const again = await world.post(`/characters/${id}/nudges`, { need: "social" });
    expect(again.status).toBe(400);
    expect((await world.post(`/characters/${id}/nudges`, { need: "luck" })).status).toBe(400);
  });

  it("charges for the chai, and refuses while they are asleep", async () => {
    world = await makeWorld();
    const id = await world.createActive();
    world.advance(9 * MIN); // 16:30, most of a working day behind them
    const tired = await now(id);
    expect(tired.needs.energy).toBeLessThan(60);
    const res = await world.post(`/characters/${id}/nudges`, { need: "energy" });
    expect(res.status).toBe(201);
    expect(res.body.statDeltas).toMatchObject({ energy: 18, money: -40 });
    expect(res.body.money).toBe(tired.money - 40);

    world.advance(9 * MIN); // 01:30
    const asleep = await now(id);
    expect(asleep.currentActivity?.type).toBe("sleep");
    const low = (["social", "mood", "hunger", "health", "energy"] as const).find((k) => asleep.needs[k] < 60);
    if (low) expect((await world.post(`/characters/${id}/nudges`, { need: low })).body.error.message).toContain("asleep");
  });
});

void REAL_DAY;
