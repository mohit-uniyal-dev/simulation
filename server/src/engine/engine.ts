import {
  GAME_DAYS_PER_MONTH,
  GAME_DAYS_PER_YEAR,
  HARD_AGE_CAP_YEARS,
  SIM_MINUTES_PER_DAY,
  ageYearsAt,
  formatMoney,
  monthlyBudget,
  packFor,
  paydayTitle,
  type CauseOfDeath,
  type CurrentActivity,
  type DecisionConsequence,
  type DecisionOption,
  type DefaultOutcome,
  type StatusEffect,
  type Needs,
  type PlanBlock,
  type SimEvent,
  type StatDeltas,
} from "@sim/shared";
import {
  ACTIVITY_RATES,
  blockCost,
  toPrice,
  HAPPENINGS,
  HAPPENING_CHANCE_PER_DAY,
  deathDescription,
  fallbackConsequence,
  routineTitle,
} from "./content";
import { effectFor } from "./effects";
import { pick, seededRng } from "./rng";

/**
 * Pure, deterministic simulation. No database, no LLM, no clock.
 *
 * Needs are stepped one game minute at a time in integer units (1 point = 600 units),
 * so advancing A->C gives exactly the same result as A->B then B->C.
 */

const UNITS = 600;
const MAX_UNITS = 100 * UNITS;
const NEED_KEYS = ["energy", "hunger", "mood", "health", "social"] as const;
/** Needs in integer units, indexed in NEED_KEYS order. */
type NeedUnits = Int32Array;
const ENERGY = 0;
const HUNGER = 1;
const MOOD = 2;
const HEALTH = 3;

export interface EngineState {
  lastAdvancedSimMinutes: number;
  needs: Needs;
  money: number;
  healthRisk: number;
  lowNeedsStreakDays: number;
  currentActivity: CurrentActivity | null;
  /** Status effects still running. */
  effects: StatusEffect[];
  /** Days in a row that ended with nothing in the bank. */
  debtDays?: number;
}

/** Something stored earlier that takes effect at a known game minute. */
export type ScheduledEffect =
  | { kind: "event"; id: string; atSimMinutes: number; statDeltas: StatDeltas }
  | {
      kind: "decision";
      id: string;
      /** The expiry minute: the default option is taken if still pending. */
      atSimMinutes: number;
      prompt: string;
      defaultOption: DecisionOption;
      /** What happens when the character decides alone, if the plan said. */
      defaultOutcome?: DefaultOutcome | null;
    };

export interface EngineInput {
  characterId: string;
  name: string;
  startAgeYears: number;
  /** 1-5 from the character's traits. */
  riskTolerance: number;
  state: EngineState;
  /** Advance up to, but not including, this game minute. */
  target: number;
  routine: PlanBlock[];
  /** Stored day plans by simDay. A day without one is a "skipped" day and uses the routine. */
  plans: Map<number, PlanBlock[]>;
  scheduled: ScheduledEffect[];
  /** Country code: sets the money scale and how amounts are written. Default GLOBAL. */
  locale?: string;
  /** Starter profession: sets the monthly pay and rent. Default designer. */
  profession?: string;
  /** Overrides the locale's money scale. */
  moneyScale?: number;
  /** Traits the character holds; each changes one thing. */
  traits?: string[];
  /** Role by NPC id, used to tell when an outcome breaks a heart. */
  npcRoles?: Record<string, string>;
}

export type EngineEvent = Omit<SimEvent, "id" | "characterId" | "simDay">;

export interface EngineResult {
  state: EngineState;
  events: EngineEvent[];
  resolvedDecisions: {
    id: string;
    optionId: string;
    consequence: DecisionConsequence;
    atSimMinutes: number;
    effect: StatusEffect | null;
  }[];
  appliedEventIds: string[];
  death: { atSimMinutes: number; cause: CauseOfDeath } | null;
  /** Skipped days (no stored plan) whose end was crossed in this run. */
  skippedDays: number;
  /** One entry per game day that ended in this run: the lowest energy of the day and the closing balance. */
  dayEnds: { day: number; minEnergy: number; money: number; lateNight: boolean; workedTired: boolean }[];
  /** Paydays crossed in this run. */
  monthsElapsed: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const toUnits = (needs: Needs): NeedUnits =>
  Int32Array.from(NEED_KEYS.map((k) => Math.round(needs[k] * UNITS)));
const toPoints = (u: NeedUnits): Needs => ({
  energy: u[0]! / UNITS,
  hunger: u[1]! / UNITS,
  mood: u[2]! / UNITS,
  health: u[3]! / UNITS,
  social: u[4]! / UNITS,
});

/** Integer per-minute unit changes per activity: perHour * 600 / 60. */
const MINUTE_RATES = Object.fromEntries(
  Object.entries(ACTIVITY_RATES).map(([activity, rates]) => [
    activity,
    Int32Array.from(NEED_KEYS.map((k) => Math.round((rates[k] ?? 0) * 10))),
  ]),
) as Record<string, Int32Array>;

/** Chance of dying of age-related causes in one game year. */
export function annualAgeHazard(ageYears: number): number {
  return Math.min(1, 0.0003 * Math.exp(0.09 * (ageYears - 20)));
}

export function blockAt(blocks: PlanBlock[], minuteOfDay: number): PlanBlock {
  return blocks.find((b) => minuteOfDay >= b.startMin && minuteOfDay < b.endMin) ?? blocks[0]!;
}

export function activityAt(blocks: PlanBlock[], simMinutes: number): CurrentActivity {
  const minute = simMinutes % SIM_MINUTES_PER_DAY;
  const dayStart = simMinutes - minute;
  const b = blockAt(blocks, minute);
  return {
    type: b.activityType,
    location: b.location,
    sceneKey: b.sceneKey,
    withNpcIds: b.withNpcIds,
    startedAt: dayStart + b.startMin,
    endsAt: dayStart + b.endMin,
    note: b.note,
    thoughts: b.thoughts ?? [],
  };
}

export function advance(input: EngineInput): EngineResult {
  const { characterId, name, startAgeYears, target, routine, plans } = input;
  const needs = toUnits(input.state.needs);
  let money = input.state.money;
  let healthRisk = input.state.healthRisk;
  let streak = input.state.lowNeedsStreakDays;
  let effects = input.state.effects ?? [];
  let debtDays = input.state.debtDays ?? 0;
  const moneyScale = input.moneyScale ?? packFor(input.locale).moneyScale;
  const npcRoles = input.npcRoles ?? {};

  const events: EngineEvent[] = [];
  const resolvedDecisions: EngineResult["resolvedDecisions"] = [];
  const appliedEventIds: string[] = [];
  let death: EngineResult["death"] = null;
  let skippedDays = 0;
  const dayEnds: EngineResult["dayEnds"] = [];
  let monthsElapsed = 0;
  let dayMinEnergy = needs[ENERGY]!;
  let dayLate = false;
  let dayWorkedTired = false;
  const traits = new Set(input.traits ?? []);
  const nightOwl = traits.has("night_owl");
  const frugal = traits.has("frugal_hustler");
  const peopleFirst = traits.has("people_first");
  const workaholic = traits.has("workaholic");

  const scheduled = [...input.scheduled].sort(
    (a, b) => a.atSimMinutes - b.atSimMinutes || a.id.localeCompare(b.id),
  );
  let si = 0;

  const applyDeltas = (d: StatDeltas) => {
    for (let i = 0; i < NEED_KEYS.length; i++) {
      const v = d[NEED_KEYS[i]!];
      if (v) needs[i] = clamp(needs[i]! + Math.round(v * UNITS), 0, MAX_UNITS);
    }
    if (d.money) money += Math.round(d.money);
  };

  const endOfDay = (day: number, planned: boolean, dayEnd: number) => {
    const pts = toPoints(needs);
    const critical = pts.hunger < 15 || pts.energy < 15 || pts.health < 20;
    streak = critical ? streak + 1 : 0;
    if (pts.health < 40) healthRisk += 0.01;
    healthRisk += 0.005 * streak;
    if (!critical && pts.health >= 40) healthRisk *= 0.97;
    healthRisk = clamp(healthRisk, 0, 1);

    if (!planned) {
      skippedDays++;
      const rng = seededRng(characterId, day, "happening");
      if (rng() < HAPPENING_CHANCE_PER_DAY) {
        const picked = pick(HAPPENINGS, rng());
        const happening = {
          title: picked.title,
          statDeltas: picked.statDeltas.money
            ? { ...picked.statDeltas, money: picked.statDeltas.money * moneyScale }
            : picked.statDeltas,
        };
        applyDeltas(happening.statDeltas);
        events.push({
          simMinutes: day * SIM_MINUTES_PER_DAY + 480 + Math.floor(rng() * 720),
          activityType: null,
          sceneKey: null,
          location: null,
          withNpcIds: [],
          title: happening.title,
          narrative: null,
          statDeltas: happening.statDeltas,
          importance: 3,
          kind: "notable",
          decisionId: null,
        });
      }
    }

    const age = ageYearsAt(startAgeYears, day);
    // Counted before payday, so a month that ran dry still shows as one.
    debtDays = money <= 0 ? debtDays + 1 : 0;

    // Payday: the month's pay comes in and the rent and bills go out, in one diary line.
    if ((day + 1) % GAME_DAYS_PER_MONTH === 0) {
      const budget = monthlyBudget(input.profession, input.locale, age);
      const scaled = { ...budget, pay: (budget.pay / packFor(input.locale).moneyScale) * moneyScale, rent: (budget.rent / packFor(input.locale).moneyScale) * moneyScale };
      const net = Math.round(scaled.pay - scaled.rent);
      money += net;
      monthsElapsed++;
      events.push({
        simMinutes: dayEnd - 1,
        activityType: null,
        sceneKey: null,
        location: null,
        withNpcIds: [],
        title: paydayTitle(scaled, input.locale),
        narrative: `${name} starts the new month with ${formatMoney(money, input.locale)}.`,
        statDeltas: { money: net },
        importance: 2,
        kind: "notable",
        decisionId: null,
      });
    }

    if ((day + 1) % GAME_DAYS_PER_YEAR === 0) {
      const newAge = age + 1;
      events.push({
        simMinutes: dayEnd,
        activityType: null,
        sceneKey: null,
        location: null,
        withNpcIds: [],
        title: `Turned ${newAge}`,
        narrative: null,
        statDeltas: {},
        importance: newAge % 10 === 0 ? 3 : 2,
        kind: "notable",
        decisionId: null,
      });
    }

    dayEnds.push({ day, minEnergy: dayMinEnergy / UNITS, money, lateNight: dayLate, workedTired: dayWorkedTired });
    dayMinEnergy = needs[ENERGY]!;
    dayLate = false;
    dayWorkedTired = false;

    // Mortality: one seeded draw per game day against the summed daily risks.
    const rng = seededRng(characterId, day, "mortality");
    const u = rng();
    const neglect =
      streak >= 5 && pts.health <= 0 ? 1 : streak >= 3 ? Math.min(0.9, 0.2 * (streak - 2)) : 0;
    const illness = healthRisk * 0.04;
    const accident = (0.0015 * (input.riskTolerance / 3)) / GAME_DAYS_PER_YEAR;
    const ageRisk = annualAgeHazard(age) / GAME_DAYS_PER_YEAR;

    let category: CauseOfDeath["category"] | null = null;
    if (age >= HARD_AGE_CAP_YEARS) category = "old_age";
    else if (u < neglect) category = "neglect";
    else if (u < neglect + illness) category = streak >= 3 ? "neglect" : "illness";
    else if (u < neglect + illness + accident) category = "accident";
    else if (u < neglect + illness + accident + ageRisk) category = age >= 65 ? "old_age" : "illness";

    if (category) {
      const cause = { category, description: deathDescription(category, rng()) };
      death = { atSimMinutes: dayEnd, cause };
      events.push({
        simMinutes: dayEnd,
        activityType: null,
        sceneKey: null,
        location: null,
        withNpcIds: [],
        title: `${name} died at ${age}`,
        narrative: cause.description,
        statDeltas: {},
        importance: 5,
        kind: "death",
        decisionId: null,
      });
    }
  };

  let m = input.state.lastAdvancedSimMinutes;
  let curDay = -1;
  let blocks = routine;
  let planned = false;
  let bi = 0;

  while (m < target && !death) {
    const day = Math.floor(m / SIM_MINUTES_PER_DAY);
    const mod = m - day * SIM_MINUTES_PER_DAY;
    if (day !== curDay) {
      curDay = day;
      const plan = plans.get(day);
      planned = plan !== undefined;
      blocks = plan ?? routine;
      bi = 0;
    }
    while (blocks[bi]!.endMin <= mod) bi++;
    const block = blocks[bi]!;

    // Effects due at or before this minute (anything overdue applies now).
    while (si < scheduled.length && scheduled[si]!.atSimMinutes <= m) {
      const effect = scheduled[si++]!;
      if (effect.kind === "event") {
        applyDeltas(effect.statDeltas);
        appliedEventIds.push(effect.id);
      } else {
        // The plan may say what happens when they decide alone; otherwise use the fixed outcome for the risk level.
        const consequence: DecisionConsequence = effect.defaultOutcome
          ? {
              narrative: effect.defaultOutcome.narrative,
              statDeltas: effect.defaultOutcome.statDeltas,
              npcAffinityDeltas: effect.defaultOutcome.npcAffinityDeltas ?? [],
              factChanges: {},
              healthRiskDelta: 0,
              fatal: false,
              statusEffect: effect.defaultOutcome.statusEffect ?? null,
            }
          : fallbackConsequence(name, effect.defaultOption, false);
        applyDeltas(consequence.statDeltas);
        healthRisk = clamp(healthRisk + consequence.healthRiskDelta, 0, 1);
        const mark = effectFor(consequence, npcRoles, m, effect.id);
        if (mark) effects = [mark];
        resolvedDecisions.push({
          id: effect.id,
          optionId: effect.defaultOption.id,
          consequence,
          atSimMinutes: m,
          effect: mark,
        });
        events.push({
          simMinutes: m,
          activityType: null,
          sceneKey: null,
          location: null,
          withNpcIds: [],
          title: `Decided alone: ${effect.defaultOption.label}`,
          narrative: consequence.narrative,
          statDeltas: consequence.statDeltas,
          importance: 3,
          kind: "decision_result",
          decisionId: effect.id,
        });
      }
    }

    if (planned && mod === block.startMin) {
      events.push({
        simMinutes: m,
        activityType: block.activityType,
        sceneKey: block.sceneKey,
        location: block.location,
        withNpcIds: block.withNpcIds,
        title: routineTitle(block.activityType, block.location, block.note),
        narrative: null,
        statDeltas: {},
        importance: 1,
        kind: "routine",
        decisionId: null,
      });
    }

    const rates = MINUTE_RATES[block.activityType]!;
    const activity = block.activityType;
    if (activity === "work" && needs[ENERGY]! < 30 * UNITS) dayWorkedTired = true;
    for (let i = 0; i < 5; i++) {
      let rate = rates[i]!;
      // Each trait changes one thing.
      if (i === ENERGY && nightOwl && rate < 0 && activity !== "sleep" && (mod >= 1200 || mod < 120)) rate = Math.trunc(rate / 2);
      else if (i === MOOD && peopleFirst && rate > 0 && activity === "socialize") rate = Math.trunc(rate * 1.5);
      else if (i === MOOD && workaholic && rate < 0 && activity === "work") rate = 0;
      const v = needs[i]! + rate;
      needs[i] = v < 0 ? 0 : v > MAX_UNITS ? MAX_UNITS : v;
    }
    // Running on empty wears health down.
    let wear = 0;
    if (needs[HUNGER]! < 15 * UNITS) wear += 15;
    if (needs[ENERGY]! < 10 * UNITS) wear += 10;
    if (needs[MOOD]! < 10 * UNITS) wear += 3;
    if (wear) needs[HEALTH] = Math.max(0, needs[HEALTH]! - wear);
    if (needs[ENERGY]! < dayMinEnergy) dayMinEnergy = needs[ENERGY]!;

    if (mod === block.endMin - 1) {
      // What this part of the day cost: a fare, a chai, a dinner out. Home is free.
      const cost = toPrice(blockCost(block, day) * (frugal ? 0.75 : 1), moneyScale);
      if (cost > 0 && money <= 0) {
        // Nothing in the bank: they walk instead of paying the fare, and go without the meal out.
        applyDeltas({ mood: -4, energy: -3, ...(block.activityType === "eat" ? { hunger: -12 } : {}) });
      } else {
        money -= cost;
      }
    }

    m++;
    if (m % SIM_MINUTES_PER_DAY === 0) {
      // Still up when the day turned over.
      dayLate = activity !== "sleep";
      endOfDay(day, planned, m);
    }
  }

  const finalDeath = death as EngineResult["death"];
  return {
    state: {
      lastAdvancedSimMinutes: m,
      needs: toPoints(needs),
      money,
      healthRisk,
      lowNeedsStreakDays: streak,
      debtDays,
      effects: finalDeath ? [] : effects.filter((e) => e.untilSimMinutes > m),
      currentActivity: finalDeath
        ? null
        : activityAt(plans.get(Math.floor(m / SIM_MINUTES_PER_DAY)) ?? routine, m),
    },
    events,
    resolvedDecisions,
    appliedEventIds,
    death: finalDeath,
    skippedDays,
    dayEnds,
    monthsElapsed,
  };
}
