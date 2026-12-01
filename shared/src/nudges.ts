import { formatMoney, packFor } from "./locales";

/**
 * Need nudges: one small thing the player can make the character do, right now, for a need
 * that is running low. They are the tactile bit between crossroads: one tap, a short wait
 * before the same need can be nudged again.
 */

export const NEED_KEYS = ["energy", "hunger", "mood", "health", "social"] as const;
export type NeedKey = (typeof NEED_KEYS)[number];

/** A ring offers its nudge below this value. */
export const NUDGE_BELOW = 60;
/** Game minutes before the same need can be nudged again (4 game hours, 4 real minutes). */
export const NUDGE_COOLDOWN_MINUTES = 240;

export interface NudgeOption {
  need: NeedKey;
  /** Stable id stored with the nudge. */
  key: string;
  label: string;
  /** Cost before the locale's money scale. Zero is free. */
  cost: number;
  /** What it does to the needs. */
  gains: Partial<Record<NeedKey, number>>;
  /** The diary line. */
  diary: string;
}

/** For each need: the usual nudge, and the free one offered when there is no money for it. */
const NUDGES: Record<NeedKey, { paid?: NudgeOption; free: NudgeOption }> = {
  energy: {
    paid: { need: "energy", key: "chai_snack", label: "Grab chai and a snack", cost: 1.6, gains: { energy: 18, hunger: 6 }, diary: "Stopped for a chai and something to eat" },
    free: { need: "energy", key: "power_nap", label: "Take a 20-minute power nap", cost: 0, gains: { energy: 20 }, diary: "Took a twenty-minute nap" },
  },
  hunger: {
    paid: { need: "hunger", key: "proper_meal", label: "Eat something proper", cost: 3.2, gains: { hunger: 30, mood: 3 }, diary: "Sat down to a proper plate of food" },
    free: { need: "hunger", key: "kitchen_shelf", label: "Raid the kitchen shelf", cost: 0, gains: { hunger: 16 }, diary: "Made a meal out of what was on the shelf" },
  },
  mood: {
    free: { need: "mood", key: "fresh_air", label: "Step out for some air", cost: 0, gains: { mood: 12, energy: -2 }, diary: "Stepped out for ten minutes of air" },
  },
  health: {
    free: { need: "health", key: "stretch_water", label: "Stretch and drink water", cost: 0, gains: { health: 6, energy: 3 }, diary: "Stretched, and drank a full glass of water" },
  },
  social: {
    free: { need: "social", key: "text_friend", label: "Text a friend", cost: 0, gains: { social: 14, mood: 3 }, diary: "Texted a friend, who wrote straight back" },
  },
};

export const isNeedKey = (value: unknown): value is NeedKey => typeof value === "string" && (NEED_KEYS as readonly string[]).includes(value);

/** What a nudge costs in the locale's own money (whole tens for rupees). */
export function nudgePrice(option: NudgeOption, localeCode: string | null | undefined): number {
  if (option.cost <= 0) return 0;
  const scale = packFor(localeCode).moneyScale;
  const step = scale >= 10 ? 10 : 1;
  return Math.max(step, Math.round((option.cost * scale) / step) * step);
}

/** The nudge on offer for a need: the paid one when they can afford it, otherwise the free one. */
export function nudgeFor(need: NeedKey, money: number, localeCode: string | null | undefined): NudgeOption {
  const { paid, free } = NUDGES[need];
  return paid && money >= nudgePrice(paid, localeCode) ? paid : free;
}

const NEED_NAMES: Record<NeedKey, string> = { energy: "Energy", hunger: "Hunger", mood: "Mood", health: "Health", social: "Social" };

/** "−₹40, +18 Energy, +6 Hunger" */
export function nudgeSummary(option: NudgeOption, localeCode: string | null | undefined): string {
  const parts: string[] = [];
  const price = nudgePrice(option, localeCode);
  if (price) parts.push(`−${formatMoney(price, localeCode)}`);
  // The need the nudge is for comes first.
  for (const key of [option.need, ...NEED_KEYS.filter((k) => k !== option.need)]) {
    const v = option.gains[key];
    if (v) parts.push(`${v > 0 ? "+" : "−"}${Math.abs(v)} ${NEED_NAMES[key]}`);
  }
  return parts.join(", ");
}
