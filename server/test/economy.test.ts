import { afterEach, describe, expect, it } from "vitest";
import { GAME_DAYS_PER_MONTH, NowResponseSchema, SIM_MINUTES_PER_DAY, monthlyBudget, paydayTitle, type PlanBlock } from "@sim/shared";
import { blockCost, toPrice } from "../src/engine/content";
import { advance, type EngineState } from "../src/engine/engine";
import { REAL_DAY, makeWorld, type World } from "./helpers";

let world: World | undefined;
afterEach(async () => {
  await world?.close();
  world = undefined;
});

const DAY = SIM_MINUTES_PER_DAY;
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

/** A weekday: home, two fares, a chai, a day's work, a dinner out. */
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

const state = (money: number): EngineState => ({
  lastAdvancedSimMinutes: 0,
  needs: { energy: 80, hunger: 70, mood: 70, health: 85, social: 45 },
  money,
  healthRisk: 0,
  lowNeedsStreakDays: 0,
  currentActivity: null,
  effects: [],
});

const run = (target: number, over: Partial<Parameters<typeof advance>[0]> = {}) =>
  advance({
    characterId: "econ",
    name: "Asha",
    startAgeYears: 22,
    riskTolerance: 1,
    state: state(30000),
    target,
    routine: weekday,
    plans: new Map(),
    scheduled: [],
    locale: "IN",
    profession: "designer",
    ...over,
  });

describe("daily expenses", () => {
  it("charges for going out and nothing for staying in", () => {
    for (let day = 0; day < 40; day++) {
      for (const b of weekday) {
        const rupees = toPrice(blockCost(b, day), 25);
        if (b.sceneKey.startsWith("home_") || b.activityType === "work") expect(rupees).toBe(0);
        if (b.activityType === "commute") {
          expect(rupees).toBeGreaterThanOrEqual(60);
          expect(rupees).toBeLessThanOrEqual(150);
        }
        if (b.sceneKey === "cafe_social") {
          expect(rupees).toBeGreaterThanOrEqual(50);
          expect(rupees).toBeLessThanOrEqual(180);
        }
        if (b.sceneKey === "restaurant_eat") expect(rupees).toBe(250);
        expect(rupees % 10).toBe(0);
      }
    }
    // The same block costs a few dollars in the Global setting.
    expect(toPrice(blockCost(weekday[7]!, 0), 1)).toBe(10);
    expect(toPrice(blockCost(weekday[2]!, 0), 1)).toBeLessThanOrEqual(6);
  });

  it("takes a day's spending off the balance, the same however the day is split", () => {
    const whole = run(DAY);
    const spent = 30000 - whole.state.money;
    expect(spent).toBeGreaterThanOrEqual(60 + 60 + 50 + 250);
    expect(spent).toBeLessThanOrEqual(150 + 150 + 180 + 250);
    const half = run(700);
    const rest = run(DAY, { state: half.state });
    expect(rest.state.money).toBe(whole.state.money);
  });
});

describe("payday and rent", () => {
  it("sets pay and rent by profession, country and stage of life", () => {
    expect(monthlyBudget("student", "IN", 19)).toMatchObject({ pay: 5000, rent: 2500, payLabel: "allowance" });
    expect(monthlyBudget("teacher", "IN", 24)).toMatchObject({ pay: 25000, rent: 8000 });
    expect(monthlyBudget("designer", "IN", 22)).toMatchObject({ pay: 30000, rent: 10000 });
    expect(monthlyBudget("construction", "IN", 23)).toMatchObject({ pay: 30000, rent: 10000 });
    expect(monthlyBudget("scientist", "IN", 25)).toMatchObject({ pay: 35000, rent: 11000 });
    expect(monthlyBudget("doctor", "IN", 25)).toMatchObject({ pay: 45000, rent: 14000 });
    expect(monthlyBudget("designer", "GLOBAL", 22)).toMatchObject({ pay: 1200, rent: 400 });
    // Later in life the pay is higher and so is the rent, which never passes ₹20,000.
    const mid = monthlyBudget("doctor", "IN", 45);
    expect(mid.pay).toBe(135000);
    expect(mid.rent).toBe(20000);
    expect(monthlyBudget("student", "IN", 45).payLabel).toBe("salary");
    expect(paydayTitle(monthlyBudget("designer", "IN", 22), "IN")).toBe("Payday: ₹30,000 salary in, ₹10,000 rent and bills out");
    expect(paydayTitle(monthlyBudget("student", "IN", 19), "IN")).toBe("Allowance day: ₹5,000 allowance in, ₹2,500 hostel and mess fees out");
  });

  it("pays the salary and takes the rent every 30 game days, with one diary line", () => {
    const before = run((GAME_DAYS_PER_MONTH - 1) * DAY);
    expect(before.events.filter((e) => e.title.startsWith("Payday"))).toHaveLength(0);
    expect(before.state.money).toBeLessThan(30000);

    const month = run(GAME_DAYS_PER_MONTH * DAY);
    const paydays = month.events.filter((e) => e.title.startsWith("Payday"));
    expect(paydays).toHaveLength(1);
    expect(paydays[0]!.statDeltas.money).toBe(20000);
    expect(paydays[0]!.kind).toBe("notable");
    expect(paydays[0]!.narrative).toContain("₹");
    const lastDay = run(GAME_DAYS_PER_MONTH * DAY, { state: before.state });
    expect(lastDay.state.money).toBe(month.state.money);
    expect(month.state.money - before.state.money).toBeGreaterThan(19000);

    // A designer's month leaves a little over: pay in, rent and thirty days of fares and chai out.
    expect(month.state.money).toBeGreaterThan(30000);
    expect(month.state.money).toBeLessThan(40000);
    expect(run(3 * GAME_DAYS_PER_MONTH * DAY).events.filter((e) => e.title.startsWith("Payday"))).toHaveLength(3);
  });

  it("leaves a student close to the line", () => {
    const month = run(GAME_DAYS_PER_MONTH * DAY, { profession: "student", startAgeYears: 19, state: state(8000) });
    expect(month.events.some((e) => e.title.startsWith("Allowance day"))).toBe(true);
    expect(month.state.money).toBeLessThan(8000);
  });
});

describe("the balance on screen", () => {
  it("reports the days to payday, and low cash once the balance is under the line", async () => {
    world = await makeWorld();
    const id = await world.createActive();
    const now = async () => NowResponseSchema.parse((await world!.get(`/characters/${id}/now`)).body);
    const first = await now();
    expect(first.daysToPayday).toBe(30);
    expect(first.lowCash).toBe(false);

    world.advance(REAL_DAY); // a full game month... of 60 game days at 24 real minutes each
    const later = await now();
    expect(later.simDay).toBe(60);
    expect(later.daysToPayday).toBe(30);
    expect(later.money).toBeGreaterThan(30000); // two paydays
    const diary = (await world.get(`/characters/${id}/timeline?limit=100`)).body.events as { title: string }[];
    expect(diary.some((e) => e.title.startsWith("Payday: ₹30,000 salary in"))).toBe(true);

    expect((await world.post(`/dev/characters/${id}/money`, { money: 900 })).status).toBe(200);
    const broke = await now();
    expect(broke.money).toBe(900);
    expect(broke.lowCash).toBe(true);
  });
});
