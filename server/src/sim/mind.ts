import {
  CONFIDANT,
  KEEPSAKE_AWARD_DAY,
  KEEPSAKE_SAVINGS,
  KEEPSAKE_WANTS,
  TRAITS,
  TRAIT_KEYS,
  TRAIT_SLOTS,
  TRAIT_THRESHOLD,
  bondTierIndex,
  formatMoney,
  packFor,
  type Keepsake,
  type Mind,
  type TraitKey,
} from "@sim/shared";

/**
 * Pure rules for the two lasting marks on a life: keepsakes (what has appeared in the
 * room) and traits (what the character has become). Both are worked out from what has
 * already happened, so they give the same answer however the time is sliced.
 */

export const emptyMind = (): Mind => ({ traits: [], offers: [], declined: [], counts: { late: 0, hustle: 0, people: 0, pushed: 0 }, debtSeen: false });

const COUNTER: Record<TraitKey, keyof Mind["counts"]> = { night_owl: "late", frugal_hustler: "hustle", people_first: "people", workaholic: "pushed" };

/** What one stretch of life adds to the patterns being watched. */
export interface Behaviour {
  /** Decisions made or nudges given late at night, and nights that ran past midnight. */
  late?: number;
  /** Choices that paid, and savings targets hit (worth two). */
  hustle?: number;
  /** Choices that left someone closer. */
  people?: number;
  /** Days worked on empty, and choices that cost a lot of energy. */
  pushed?: number;
  /** The balance was at or below zero for two days running. */
  debtSeen?: boolean;
}

/** What a resolved decision says about the character. */
export function behaviourOf(consequence: { statDeltas: { money?: number; energy?: number }; npcAffinityDeltas: { delta: number }[] }): Behaviour {
  const closer = consequence.npcAffinityDeltas.reduce((sum, d) => sum + d.delta, 0);
  return {
    hustle: (consequence.statDeltas.money ?? 0) > 0 ? 1 : 0,
    people: closer > 0 ? 1 : 0,
    pushed: (consequence.statDeltas.energy ?? 0) <= -10 ? 1 : 0,
  };
}

/** Adds behaviour to the counts and offers any trait whose pattern has now shown often enough. */
export function noteBehaviour(mind: Mind, seen: Behaviour): { mind: Mind; offered: TraitKey[] } {
  const counts = {
    late: mind.counts.late + (seen.late ?? 0),
    hustle: mind.counts.hustle + (seen.hustle ?? 0),
    people: mind.counts.people + (seen.people ?? 0),
    pushed: mind.counts.pushed + (seen.pushed ?? 0),
  };
  const held = new Set(mind.traits.map((t) => t.key));
  const offered: TraitKey[] = [];
  // Offers stop once the slots are full, counting those already on the table.
  let room = TRAIT_SLOTS - mind.traits.length - mind.offers.length;
  for (const key of TRAIT_KEYS) {
    if (room <= 0) break;
    if (held.has(key) || mind.offers.includes(key) || mind.declined.includes(key)) continue;
    if (counts[COUNTER[key]] >= TRAIT_THRESHOLD) {
      offered.push(key);
      room--;
    }
  }
  return { mind: { ...mind, counts, offers: [...mind.offers, ...offered], debtSeen: mind.debtSeen || Boolean(seen.debtSeen) }, offered };
}

/** The player's answer to an offered trait. */
export function answerOffer(mind: Mind, key: TraitKey, accept: boolean, simDay: number): Mind | null {
  if (!mind.offers.includes(key)) return null;
  const offers = mind.offers.filter((k) => k !== key);
  if (!accept) return { ...mind, offers, declined: [...mind.declined, key] };
  if (mind.traits.length >= TRAIT_SLOTS) return null;
  return { ...mind, offers, traits: [...mind.traits, { key, name: TRAITS[key].name, day: simDay }] };
}

export interface KeepsakeContext {
  locale: string;
  characterName: string;
  simDay: number;
  ageYears: number;
  startAgeYears: number;
  money: number;
  employer: string;
  people: { id: string; name: string; role: string; affinity: number }[];
  wantsDone: number;
  debtSeen: boolean;
}

const first = (name: string) => name.split(" ")[0]!;

/** Keepsakes that have been earned and are not in the room yet. Each is earned once. */
export function keepsakesDue(have: Keepsake[], ctx: KeepsakeContext): Keepsake[] {
  const owned = new Set(have.map((k) => k.key));
  const due: Keepsake[] = [];
  const add = (key: string, kind: Keepsake["kind"], name: string, from: string) => {
    if (!owned.has(key)) due.push({ key, kind, name, day: ctx.simDay, from });
  };
  const scale = packFor(ctx.locale).moneyScale;

  for (const p of ctx.people) {
    if (bondTierIndex(p.affinity) < CONFIDANT) continue;
    if (p.role === "family") add("planter", "planter", `A brass planter from ${first(p.name)}`, `${first(p.name)} became a Confidant`);
    else add(`photo:${p.id}`, "photo", `A framed photo with ${first(p.name)}`, `${first(p.name)} became a Confidant`);
  }
  if (ctx.money >= KEEPSAKE_SAVINGS * scale) add("lamp", "lamp", "A proper reading lamp", `Savings passed ${formatMoney(KEEPSAKE_SAVINGS * scale, ctx.locale)}`);
  // A year into the job; someone who starts later in life has theirs already.
  if (ctx.simDay >= KEEPSAKE_AWARD_DAY || ctx.startAgeYears >= 35) {
    add("trophy", "trophy", ctx.employer ? `An award from ${ctx.employer}` : "An award from work", ctx.startAgeYears >= 35 ? "Years of good work" : "A first full year in the job");
  }
  if (ctx.debtSeen && ctx.money > packFor(ctx.locale).lowCash * 2) add("coin_jar", "coin_jar", "A lucky coin jar", "Came back from being in debt");
  if (ctx.wantsDone >= KEEPSAKE_WANTS) add("journals", "journals", "A stack of filled journals", `${KEEPSAKE_WANTS} wants fulfilled`);
  return due;
}
