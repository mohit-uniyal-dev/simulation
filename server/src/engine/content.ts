import type {
  ActivityTypeSchema,
  PlanBlock,
  CauseOfDeath,
  DecisionConsequence,
  DecisionOption,
  StatDeltas,
} from "@sim/shared";
import type { z } from "zod";

type ActivityType = z.infer<typeof ActivityTypeSchema>;

/** Change per game hour, in points (at most one decimal place). Money is handled separately: see blockCost. */
export const ACTIVITY_RATES: Record<ActivityType, StatDeltas> = {
  sleep: { energy: 12, hunger: -2, mood: 1, health: 0.5, social: -0.5 },
  eat: { energy: 2, hunger: 60, mood: 3, social: -0.5 },
  work: { energy: -5, hunger: -4, mood: -2, social: 1 },
  commute: { energy: -3, hunger: -3, mood: -2, social: -1 },
  exercise: { energy: -10, hunger: -6, mood: 5, health: 3, social: -1 },
  socialize: { energy: -3, hunger: -3, mood: 6, social: 20 },
  leisure: { energy: -1, hunger: -3, mood: 5, social: -1 },
  hygiene: { hunger: -2, mood: 2, health: 1, social: -1 },
  chores: { energy: -4, hunger: -3, mood: -1, social: -1 },
  shopping: { energy: -3, hunger: -3, mood: 1, social: -0.5 },
  study: { energy: -4, hunger: -3, mood: -1, social: -1 },
  rest: { energy: 5, hunger: -2, mood: 2, health: 0.5, social: -1 },
};

/**
 * What an ordinary block of the day costs, before the locale's money scale (India
 * multiplies by 25, so 4 is about ₹100). Home is free: sleeping, a meal cooked at home,
 * an evening on the sofa. Going out costs: a fare, a chai, a dinner, the shopping.
 * Prices vary a little from one day to the next, the same way for the same day.
 */
export function blockCost(block: Pick<PlanBlock, "activityType" | "sceneKey" | "startMin">, day: number): number {
  const wobble = ((day * 7 + block.startMin / 15) % 10) / 9; // 0..1, stable for a given day and block
  const between = (lo: number, hi: number) => lo + (hi - lo) * wobble;
  const out = block.sceneKey === "cafe_social" ? between(2, 7.2) : block.sceneKey === "restaurant_eat" || block.sceneKey === "bar_social" ? 10 : 0;
  switch (block.activityType) {
    case "commute":
      return between(2.4, 6); // ₹60-150
    case "eat":
    case "socialize":
      return out; // chai or coffee ₹50-180; a dinner or a night out ₹250
    case "shopping":
      return between(10, 16); // ₹250-400
    default:
      return 0;
  }
}

/** A price in the locale's money: whole tens where the unit is small (rupees), whole units otherwise. */
export function toPrice(base: number, moneyScale: number): number {
  if (base <= 0) return 0;
  const step = moneyScale >= 10 ? 10 : 1;
  return Math.max(step, Math.round((base * moneyScale) / step) * step);
}

const ACTIVITY_VERBS: Record<ActivityType, string> = {
  sleep: "Sleeping",
  eat: "Eating",
  work: "Working",
  commute: "Commuting",
  exercise: "Working out",
  socialize: "Catching up with people",
  leisure: "Relaxing",
  hygiene: "Getting ready",
  chores: "Doing chores",
  shopping: "Shopping",
  study: "Studying",
  rest: "Resting",
};

const ON_THE_MOVE: ActivityType[] = ["commute"];

export function routineTitle(activityType: ActivityType, location: string, note: string): string {
  if (note) return `${note} (${location})`;
  return `${ACTIVITY_VERBS[activityType]} ${ON_THE_MOVE.includes(activityType) ? "on" : "at"} ${location}`;
}

/** Used when NarrateMoment is unavailable or over its cap. */
export function templateNarrative(name: string, title: string, location: string | null): string {
  const lower = title.charAt(0).toLowerCase() + title.slice(1);
  return location && !title.includes(location) ? `${name}: ${lower}, at ${location}.` : `${name}: ${lower}.`;
}

/** Things that can happen on a game day nobody was watching. */
export const HAPPENINGS: { title: string; statDeltas: StatDeltas }[] = [
  { title: "Caught a bad cold", statDeltas: { health: -8, energy: -10 } },
  { title: "Got a small bonus at work", statDeltas: { money: 200, mood: 6 } },
  { title: "Reconnected with an old friend", statDeltas: { social: 15, mood: 5 } },
  { title: "Had an unexpected repair bill", statDeltas: { money: -150, mood: -5 } },
  { title: "Slept badly for a few nights", statDeltas: { energy: -15, mood: -4 } },
  { title: "Took a spontaneous day trip", statDeltas: { mood: 10, money: -60 } },
  { title: "Had a tense week at work", statDeltas: { mood: -8, energy: -5 } },
  { title: "Picked up a new hobby", statDeltas: { mood: 8 } },
  { title: "Twisted an ankle on the stairs", statDeltas: { health: -6, mood: -3 } },
  { title: "Hosted a dinner that went well", statDeltas: { social: 12, mood: 6, money: -40 } },
];

export const HAPPENING_CHANCE_PER_DAY = 0.12;

const DEATH_DESCRIPTIONS: Record<CauseOfDeath["category"], string[]> = {
  old_age: [
    "Died peacefully in their sleep after a long life.",
    "Passed away quietly at home, at a great age.",
  ],
  illness: [
    "Died after a short illness that came on suddenly.",
    "Lost a long fight with a serious illness.",
  ],
  accident: [
    "Died in a road accident on an ordinary afternoon.",
    "Was killed in a sudden accident while travelling.",
  ],
  neglect: [
    "Years of exhaustion and missed meals finally took their toll.",
    "Collapsed after running their body into the ground for too long.",
  ],
  risky_decision: ["A dangerous gamble went wrong."],
  story_event: ["Died in a sudden turn of events nobody saw coming."],
};

export function deathDescription(category: CauseOfDeath["category"], r: number): string {
  const options = DEATH_DESCRIPTIONS[category];
  return options[Math.min(options.length - 1, Math.floor(r * options.length))]!;
}

/** Fixed outcome by risk level: used for expired decisions and when ResolveDecision is unavailable. */
export function fallbackConsequence(
  name: string,
  option: DecisionOption,
  byUser: boolean,
): DecisionConsequence {
  const base =
    option.risk === "high"
      ? { statDeltas: { mood: 8, health: -10, energy: -8 }, healthRiskDelta: 0.05 }
      : option.risk === "medium"
        ? { statDeltas: { mood: 5, energy: -5 }, healthRiskDelta: 0 }
        : { statDeltas: { mood: 3 }, healthRiskDelta: 0 };
  return {
    narrative: byUser
      ? `${name} went with "${option.label}".`
      : `With no nudge either way, ${name} decided alone: "${option.label}".`,
    ...base,
    npcAffinityDeltas: [],
    factChanges: {},
    fatal: false,
  };
}

export interface PoolDecision {
  prompt: string;
  expiresAfterMin: number;
  options: DecisionOption[];
  defaultOptionId: string;
}

/** Static crossroads for template day plans. Also reused by the mock provider. */
export const DECISION_POOL: PoolDecision[] = [
  {
    prompt: "A colleague offers a side project that could impress the boss but will eat every evening this week.",
    expiresAfterMin: 360,
    options: [
      { id: "a", label: "Take it on", risk: "medium", hint: "More work, maybe more recognition" },
      { id: "b", label: "Politely decline", risk: "low", hint: "Protect the evenings" },
    ],
    defaultOptionId: "b",
  },
  {
    prompt: "A friend is driving to the coast tonight for cliff diving and has one seat left.",
    expiresAfterMin: 300,
    options: [
      { id: "a", label: "Go and jump", risk: "high", hint: "A rush, and a real danger" },
      { id: "b", label: "Go but only watch", risk: "low", hint: "Good company, no risk" },
      { id: "c", label: "Stay home", risk: "low", hint: "A quiet night" },
    ],
    defaultOptionId: "c",
  },
  {
    prompt: "The landlord offers a cheaper rent in exchange for a two-year lease.",
    expiresAfterMin: 480,
    options: [
      { id: "a", label: "Sign the lease", risk: "medium", hint: "Save money, lose flexibility" },
      { id: "b", label: "Keep things as they are", risk: "low", hint: "Stay flexible" },
    ],
    defaultOptionId: "b",
  },
  {
    prompt: "A persistent cough has lasted three weeks. The clinic has a slot tomorrow morning, during work.",
    expiresAfterMin: 420,
    options: [
      { id: "a", label: "See the doctor", risk: "low", hint: "Miss a morning of work" },
      { id: "b", label: "Ignore it and push on", risk: "high", hint: "It might be nothing" },
    ],
    defaultOptionId: "a",
  },
  {
    prompt: "An old friend who drifted away sends a message asking to meet up.",
    expiresAfterMin: 360,
    options: [
      { id: "a", label: "Meet them", risk: "low", hint: "Might be awkward, might be great" },
      { id: "b", label: "Leave it unanswered", risk: "low", hint: "Let the past stay there" },
    ],
    defaultOptionId: "a",
  },
  {
    prompt: "A recruiter calls about a better-paid job at a company with a harsh reputation.",
    expiresAfterMin: 540,
    options: [
      { id: "a", label: "Go to the interview", risk: "medium", hint: "More money, more pressure" },
      { id: "b", label: "Say no thanks", risk: "low", hint: "Stay where things are known" },
    ],
    defaultOptionId: "b",
  },
];
