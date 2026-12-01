import { BOND_TIERS, CONFIDANT, bondTierIndex, formatMoney, packFor, type Aim, type Aims } from "@sim/shared";
import { seededRng } from "../engine/rng";

/**
 * One active Want and one active Fear, checked deterministically whenever the simulation
 * catches up. A Want fulfilled lifts the character and a new one takes its place; a Fear
 * come true knocks them back a little, and a new one takes its place.
 */

export interface Person {
  id: string;
  name: string;
  role: string;
  affinity: number;
}

/** What the engine saw at the end of one game day. */
export interface DayEnd {
  day: number;
  minEnergy: number;
  money: number;
  lateNight?: boolean;
  workedTired?: boolean;
}

export interface AimContext {
  characterId: string;
  locale: string;
  money: number;
  people: Person[];
  dayEnds: DayEnd[];
}

export interface AimOutcome {
  type: "want" | "fear";
  text: string;
}

const first = (name: string) => name.split(" ")[0]!;
const ENERGY_FLOOR = 30;
const ENERGY_DAYS = 3;
const EXHAUSTED_BELOW = 20;

const WANT_KINDS = ["save", "bond", "energy"] as const;
const FEAR_KINDS = ["debt", "bond_drop", "exhausted"] as const;

function makeWant(kind: (typeof WANT_KINDS)[number], ctx: AimContext, pick: number): Aim | null {
  if (kind === "save") {
    // The next round number that is at least one step (₹5,000 in India) away.
    const step = 200 * packFor(ctx.locale).moneyScale;
    const target = (Math.floor(Math.max(0, ctx.money) / step) + 2) * step;
    return { kind, text: `Save ${formatMoney(target, ctx.locale)}`, target };
  }
  if (kind === "bond") {
    // Someone they are on speaking terms with, and could be closer to.
    const open = ctx.people.filter((p) => bondTierIndex(p.affinity) >= 1 && bondTierIndex(p.affinity) < CONFIDANT);
    if (!open.length) return null;
    const person = open[Math.floor(pick * open.length)]!;
    const tier = bondTierIndex(person.affinity) + 1;
    return { kind, text: `Reach ${BOND_TIERS[tier]!.label} with ${first(person.name)}`, npcId: person.id, tier };
  }
  return { kind, text: `Keep Energy above ${ENERGY_FLOOR} for ${ENERGY_DAYS} days`, streak: 0 };
}

function makeFear(kind: (typeof FEAR_KINDS)[number], ctx: AimContext, pick: number): Aim | null {
  if (kind === "debt") return ctx.money > 0 ? { kind, text: "Fall into debt" } : null;
  if (kind === "bond_drop") {
    // Someone worth losing.
    const close = ctx.people.filter((p) => bondTierIndex(p.affinity) >= 2);
    if (!close.length) return null;
    const person = close[Math.floor(pick * close.length)]!;
    const tier = bondTierIndex(person.affinity) - 1;
    return { kind, text: `Become ${BOND_TIERS[tier]!.label} with ${first(person.name)}`, npcId: person.id, tier };
  }
  return { kind, text: "Hit Exhausted twice in a week", hits: [] };
}

/** The next aim: kinds take turns, skipping any that do not apply right now. */
function roll<K extends string>(kinds: readonly K[], make: (kind: K, pick: number) => Aim | null, seed: string, count: number, avoid?: string): Aim {
  const rng = seededRng(seed, count, "aim");
  const pick = rng();
  for (let i = 0; i < kinds.length * 2; i++) {
    const kind = kinds[(count + i) % kinds.length]!;
    if (kind === avoid && i < kinds.length) continue;
    const aim = make(kind, pick);
    if (aim) return aim;
  }
  return make(kinds[0]!, pick) ?? { kind: kinds[0]!, text: "" };
}

export function firstAims(ctx: AimContext): Aims {
  return {
    want: roll(WANT_KINDS, (k, p) => makeWant(k, ctx, p), ctx.characterId, 0),
    fear: roll(FEAR_KINDS, (k, p) => makeFear(k, ctx, p), ctx.characterId + "f", 0),
    wantsDone: 0,
    fearsMet: 0,
  };
}

function wantMet(want: Aim, ctx: AimContext): { met: boolean; want: Aim } {
  if (want.kind === "save") {
    const best = Math.max(ctx.money, ...ctx.dayEnds.map((d) => d.money));
    return { met: best >= (want.target ?? Infinity), want };
  }
  if (want.kind === "bond") {
    const person = ctx.people.find((p) => p.id === want.npcId);
    return { met: !!person && bondTierIndex(person.affinity) >= (want.tier ?? CONFIDANT + 1), want };
  }
  let streak = want.streak ?? 0;
  let met = false;
  for (const d of ctx.dayEnds) {
    streak = d.minEnergy > ENERGY_FLOOR ? streak + 1 : 0;
    if (streak >= ENERGY_DAYS) met = true;
  }
  return { met, want: { ...want, streak } };
}

function fearMet(fear: Aim, ctx: AimContext): { met: boolean; fear: Aim } {
  if (fear.kind === "debt") return { met: ctx.money <= 0 || ctx.dayEnds.some((d) => d.money <= 0), fear };
  if (fear.kind === "bond_drop") {
    const person = ctx.people.find((p) => p.id === fear.npcId);
    return { met: !!person && bondTierIndex(person.affinity) <= (fear.tier ?? -1), fear };
  }
  let hits = fear.hits ?? [];
  let met = false;
  for (const d of ctx.dayEnds) {
    if (d.minEnergy < EXHAUSTED_BELOW) hits = [...hits, d.day];
    hits = hits.filter((day) => day > d.day - 7);
    if (hits.length >= 2) met = true;
  }
  return { met, fear: { ...fear, hits } };
}

/**
 * Checks the current aims against what has happened. At most one Want and one Fear
 * resolve per call; whatever takes their place is checked next time.
 */
export function evaluateAims(current: Aims | null, ctx: AimContext): { aims: Aims; outcomes: AimOutcome[]; changed: boolean } {
  if (!current) return { aims: firstAims(ctx), outcomes: [], changed: true };
  const outcomes: AimOutcome[] = [];
  let { want, fear, wantsDone, fearsMet } = current;

  const w = wantMet(want, ctx);
  want = w.want;
  if (w.met) {
    outcomes.push({ type: "want", text: want.text });
    wantsDone += 1;
    want = roll(WANT_KINDS, (k, p) => makeWant(k, ctx, p), ctx.characterId, wantsDone, want.kind);
  }

  const f = fearMet(fear, ctx);
  fear = f.fear;
  if (f.met) {
    outcomes.push({ type: "fear", text: fear.text });
    fearsMet += 1;
    fear = roll(FEAR_KINDS, (k, p) => makeFear(k, ctx, p), ctx.characterId + "f", fearsMet, fear.kind);
  }

  const aims: Aims = { want, fear, wantsDone, fearsMet };
  return { aims, outcomes, changed: JSON.stringify(aims) !== JSON.stringify(current) };
}
