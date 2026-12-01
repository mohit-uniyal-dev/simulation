import { describe, expect, it } from "vitest";
import type { PlanBlock } from "@sim/shared";
import { advance, annualAgeHazard, type EngineInput, type EngineState } from "../src/engine/engine";
import { MockProvider } from "../src/llm/mock";

const DAY = 1440;

const block = (
  startMin: number,
  endMin: number,
  activityType: PlanBlock["activityType"],
  sceneKey: PlanBlock["sceneKey"],
): PlanBlock => ({ startMin, endMin, activityType, location: "somewhere", sceneKey, withNpcIds: [], note: "", thoughts: [] });

async function healthyRoutine(): Promise<PlanBlock[]> {
  const res = await new MockProvider().complete({
    contract: "GenerateLifeStory",
    system: "",
    user: "",
    input: {
      name: "Maya",
      startAgeYears: 22,
      traits: { ambition: 4, sociability: 3, interests: ["climbing"], background: "x" },
    },
  });
  return JSON.parse(res.text).routineTemplate;
}

const allWork: PlanBlock[] = [block(0, DAY, "work", "office_desk_work")];

const freshState = (over: Partial<EngineState> = {}): EngineState => ({
  lastAdvancedSimMinutes: 0,
  needs: { energy: 80, hunger: 70, mood: 70, health: 85, social: 45 },
  money: 1200,
  healthRisk: 0,
  lowNeedsStreakDays: 0,
  currentActivity: null,
  effects: [],
  ...over,
});

const input = (routine: PlanBlock[], over: Partial<EngineInput> = {}): EngineInput => ({
  characterId: "char-1",
  name: "Maya",
  startAgeYears: 22,
  riskTolerance: 3,
  state: freshState(),
  target: DAY,
  routine,
  plans: new Map(),
  scheduled: [],
  ...over,
});

describe("engine determinism", () => {
  it("gives identical results for identical input", async () => {
    const routine = await healthyRoutine();
    const a = advance(input(routine, { target: 10 * DAY }));
    const b = advance(input(routine, { target: 10 * DAY }));
    expect(a).toEqual(b);
  });

  it("advancing one day in one step equals advancing it in 24 steps", async () => {
    const routine = await healthyRoutine();
    const plans = new Map([[0, routine]]);
    const scheduled = [
      { kind: "event" as const, id: "e1", atSimMinutes: 615, statDeltas: { mood: -12, money: 50 } },
      {
        kind: "decision" as const,
        id: "d1",
        atSimMinutes: 900,
        prompt: "Stay late?",
        defaultOption: { id: "a", label: "Go home", risk: "medium" as const, hint: "" },
      },
    ];
    const oneStep = advance(input(routine, { plans, scheduled }));

    let state = freshState();
    const events = [];
    const resolved = [];
    for (let hour = 1; hour <= 24; hour++) {
      const target = hour * 60;
      const step = advance(
        input(routine, {
          plans,
          state,
          target,
          scheduled: scheduled.filter((s) => s.atSimMinutes < target && s.atSimMinutes >= state.lastAdvancedSimMinutes),
        }),
      );
      state = step.state;
      events.push(...step.events);
      resolved.push(...step.resolvedDecisions);
    }

    expect(state).toEqual(oneStep.state);
    expect(events).toEqual(oneStep.events);
    expect(resolved).toEqual(oneStep.resolvedDecisions);
    expect(oneStep.resolvedDecisions[0]?.optionId).toBe("a");
    expect(oneStep.appliedEventIds).toEqual(["e1"]);
  });

  it("emits routine events only for days that have a stored plan", async () => {
    const routine = await healthyRoutine();
    const skipped = advance(input(routine));
    expect(skipped.events.filter((e) => e.kind === "routine")).toHaveLength(0);
    expect(skipped.skippedDays).toBe(1);

    const planned = advance(input(routine, { plans: new Map([[0, routine]]) }));
    expect(planned.events.filter((e) => e.kind === "routine")).toHaveLength(routine.length);
    expect(planned.skippedDays).toBe(0);
  });
});

describe("needs", () => {
  it("keeps a character on a sensible routine healthy", async () => {
    const routine = await healthyRoutine();
    const result = advance(input(routine, { target: 5 * DAY, characterId: "steady" }));
    expect(result.death).toBeNull();
    const { needs } = result.state;
    expect(needs.energy).toBeGreaterThan(30);
    expect(needs.hunger).toBeGreaterThan(30);
    expect(needs.health).toBeGreaterThan(60);
    expect(result.state.lowNeedsStreakDays).toBe(0);
    // Five ordinary days cost a little; pay only arrives on payday.
    expect(result.state.money).toBeLessThan(1200);
    expect(result.state.money).toBeGreaterThan(1050);
  });

  it("keeps every need within 0-100", () => {
    const result = advance(input(allWork, { target: 2 * DAY }));
    for (const v of Object.values(result.state.needs)) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(100);
    }
  });
});

describe("mortality", () => {
  it("kills a neglected character within 5 game days, with cause neglect", () => {
    const state = freshState({ needs: { energy: 0, hunger: 0, mood: 0, health: 10, social: 0 } });
    const result = advance(input(allWork, { state, target: 30 * DAY }));
    expect(result.death?.cause.category).toBe("neglect");
    expect(result.death!.atSimMinutes).toBeLessThanOrEqual(5 * DAY);
    expect(result.death!.atSimMinutes).toBeGreaterThanOrEqual(3 * DAY);
  });

  it("stops at the moment of death and emits nothing afterwards", () => {
    const state = freshState({ needs: { energy: 0, hunger: 0, mood: 0, health: 10, social: 0 } });
    const result = advance(input(allWork, { state, target: 30 * DAY, plans: new Map([[20, allWork]]) }));
    const diedAt = result.death!.atSimMinutes;
    expect(result.state.lastAdvancedSimMinutes).toBe(diedAt);
    expect(result.state.currentActivity).toBeNull();
    expect(result.events.at(-1)?.kind).toBe("death");
    expect(result.events.every((e) => e.simMinutes <= diedAt)).toBe(true);
  });

  it("ends a life at the age cap with cause old_age", async () => {
    const routine = await healthyRoutine();
    const result = advance(input(routine, { startAgeYears: 95, target: 3 * DAY }));
    expect(result.death?.cause.category).toBe("old_age");
    expect(result.death?.atSimMinutes).toBe(DAY);
  });

  it("makes old age far more dangerous than youth", () => {
    expect(annualAgeHazard(25)).toBeLessThan(0.001);
    expect(annualAgeHazard(80)).toBeGreaterThan(0.05);
  });

  it("gives healthy lives a spread of endings, mostly in old age", async () => {
    const routine = await healthyRoutine();
    const ages: number[] = [];
    for (let i = 0; i < 24; i++) {
      const result = advance(input(routine, { characterId: `life-${i}`, target: 80 * 25 * DAY }));
      expect(result.death).not.toBeNull();
      ages.push(22 + Math.floor(result.death!.atSimMinutes / DAY / 25));
    }
    ages.sort((a, b) => a - b);
    const median = ages[12]!;
    expect(median).toBeGreaterThanOrEqual(65);
    expect(median).toBeLessThanOrEqual(90);
    expect(ages.at(-1)!).toBeLessThanOrEqual(95);
    expect(new Set(ages).size).toBeGreaterThan(5);
  }, 120_000);
});
