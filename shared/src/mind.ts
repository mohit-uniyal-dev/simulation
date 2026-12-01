/**
 * Keepsakes and traits: the two ways a life leaves a lasting mark.
 *
 * Keepsakes are objects that appear in the character's room when something big happens,
 * and stay. Traits are who the character has become: a pattern of behaviour is noticed,
 * offered, and, if the player agrees it fits, kept for life.
 */

// ---------------------------------------------------------------------------
// Keepsakes
// ---------------------------------------------------------------------------

export const KEEPSAKE_KINDS = ["photo", "planter", "lamp", "trophy", "coin_jar", "journals"] as const;
export type KeepsakeKind = (typeof KEEPSAKE_KINDS)[number];

/** At most this many are on show; newer ones take the place of the oldest. */
export const KEEPSAKE_SLOTS = 6;

/** Savings that earn the lamp, before the locale's money scale (₹1,00,000 in India). */
export const KEEPSAKE_SAVINGS = 4000;
/** Game days in a job before the first award. */
export const KEEPSAKE_AWARD_DAY = 25;
/** Wants fulfilled before the journals appear. */
export const KEEPSAKE_WANTS = 3;

// ---------------------------------------------------------------------------
// Traits
// ---------------------------------------------------------------------------

export const TRAIT_KEYS = ["night_owl", "frugal_hustler", "people_first", "workaholic"] as const;
export type TraitKey = (typeof TRAIT_KEYS)[number];

/** A life holds at most this many traits. */
export const TRAIT_SLOTS = 3;
/** How many times a pattern must show before the trait is offered. */
export const TRAIT_THRESHOLD = 3;

export interface TraitInfo {
  key: TraitKey;
  name: string;
  /** How it is earned, as told to the player once it has been. */
  earnedBy: string;
  /** The one thing it changes. */
  effect: string;
  /** Idle thoughts it adds, now and then. */
  thoughts: string[];
}

export const TRAITS: Record<TraitKey, TraitInfo> = {
  night_owl: {
    key: "night_owl",
    name: "Night Owl",
    earnedBy: "Up and deciding things after ten at night, three times",
    effect: "Evenings cost half the energy, from 8pm until bed.",
    thoughts: ["The best ideas turn up after eleven.", "Everyone else is asleep. Good.", "One more hour. The quiet is worth it."],
  },
  frugal_hustler: {
    key: "frugal_hustler",
    name: "Frugal Hustler",
    earnedBy: "Took the paying option, or hit a savings target, three times",
    effect: "Fares, chai and meals out cost a quarter less.",
    thoughts: ["That fare was four rupees more last week.", "A side job is just a salary nobody has offered yet.", "Why pay for chai when there is a flask?"],
  },
  people_first: {
    key: "people_first",
    name: "People First",
    earnedBy: "Chose the person over the plan, three times",
    effect: "Time with people lifts mood half as much again.",
    thoughts: ["I should call Maa.", "Who haven't I seen in a while?", "It was a good day because of who was in it."],
  },
  workaholic: {
    key: "workaholic",
    name: "Workaholic",
    earnedBy: "Kept working while running on empty, three times",
    effect: "Work no longer wears mood down.",
    thoughts: ["Just this one thing, then I'll stop.", "Rest is for when it is finished.", "It is not overtime if you like it."],
  },
};

export const isTraitKey = (value: unknown): value is TraitKey => typeof value === "string" && (TRAIT_KEYS as readonly string[]).includes(value);

/** Late enough to count as a night owl's hours: ten at night to five in the morning. */
export const isLateHour = (minuteOfDay: number) => minuteOfDay >= 1320 || minuteOfDay < 300;
