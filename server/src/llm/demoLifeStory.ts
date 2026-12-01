import {
  blocksCoverDay,
  packFor,
  type AiOutput,
  type DecisionConsequence,
  type DecisionOption,
  type DefaultOutcome,
  type GenerateLifeStoryOutput,
  type LifeFacts,
  type PlanBlock,
  type Presenter,
} from "@sim/shared";
import { seededRng } from "../engine/rng";
import { GLOBAL_PACK } from "./packs/global";
import { INDIA_PACK } from "./packs/india";
import { first, type Crossroad, type Outcome, type Phase, type Seg, type StoryPack, type Track } from "./packs/types";

/**
 * The keyless provider's brain. When the server runs without an API key, every AI
 * contract is answered here from a hand-written story pack for the character's country
 * (see ./packs). Nothing calls a model, so it is free, instant and identical everywhere.
 */

export type { Phase };
export const phaseForAge = (ageYears: number): Phase => (ageYears < 35 ? "early" : ageYears < 55 ? "mid" : "late");

export const STORY_PACKS: Record<string, StoryPack> = { GLOBAL: GLOBAL_PACK, IN: INDIA_PACK };

interface WithLocale {
  locale?: { code: string } | null;
}

/** The story pack for a locale; countries without a hand-written story use the Global one. */
export const storyPack = (input: WithLocale): StoryPack => STORY_PACKS[input.locale?.code ?? "GLOBAL"] ?? GLOBAL_PACK;

const trackFor = (pack: StoryPack, employer: string): Track =>
  pack.tracks.find((t) => t.employer === employer) ?? pack.tracks[0]!;

// ---------------------------------------------------------------------------
// 4.1 Life story
// ---------------------------------------------------------------------------

export function lifeStory(
  input: WithLocale & {
    name: string;
    startAgeYears: number;
    traits: { ambition: number; sociability: number; healthHabits: number; interests: string[]; background: string };
    variant?: number;
  },
): GenerateLifeStoryOutput {
  const pack = storyPack(input);
  const { name, startAgeYears, traits } = input;
  const variant = input.variant ?? 0;
  const phase = phaseForAge(startAgeYears);
  const context = {
    name,
    age: startAgeYears,
    track: pack.tracks[variant % pack.tracks.length]!,
    city: pack.cities[variant % pack.cities.length]!,
    interest: traits.interests[variant % traits.interests.length] ?? "Reading",
    background: traits.background,
    ambitious: traits.ambition >= 4,
  };

  return {
    backstory: pack.backstory[phase](context),
    facts: pack.facts(phase, context),
    chapter: pack.chapters[phase],
    npcs: pack.npcs[phase],
    initialState: {
      needs: {
        energy: phase === "mid" ? 62 : 80,
        hunger: 70,
        mood: phase === "mid" ? 58 : 70,
        health: { early: 88, mid: 76, late: 68 }[phase] + (traits.healthHabits - 3) * 3,
        social: Math.min(90, 30 + traits.sociability * 10),
      },
      money: pack.startingMoney[phase],
    },
    routineTemplate: buildDay(pack.days[phase][0]!, context.track, new Map()),
    portraitPrompt: pack.portraitPrompt(context, phase),
  };
}

// ---------------------------------------------------------------------------
// 4.2 Day plans
// ---------------------------------------------------------------------------

function buildDay(segs: Seg[], track: Track, npcIds: Map<string, string>): PlanBlock[] {
  const fill = (s: string) => s.replaceAll("{employer}", track.employer).replaceAll("{workplace}", track.workplace);
  let cursor = 0;
  return segs.map(([minutes, activityType, location, sceneKey, note = "", thoughts = [], withNames = []]) => {
    const block: PlanBlock = {
      startMin: cursor,
      endMin: cursor + minutes,
      activityType,
      location: fill(location),
      sceneKey: sceneKey === "WORK" ? track.workScene : sceneKey,
      withNpcIds: withNames.map((n) => npcIds.get(n)).filter((id): id is string => Boolean(id)),
      note: fill(note),
      thoughts,
    };
    cursor += minutes;
    return block;
  });
}

// Fail fast at startup if an authored day does not add up to 24 hours.
for (const pack of Object.values(STORY_PACKS)) {
  for (const [phase, days] of Object.entries(pack.days)) {
    days.forEach((segs, i) => {
      if (!blocksCoverDay(buildDay(segs, pack.tracks[0]!, new Map()))) {
        throw new Error(`story pack ${pack.code}: ${phase} day ${i} does not cover 0-1440 minutes`);
      }
    });
  }
}

const plainOutcome = (o: Crossroad["outcomes"][string]): Outcome => ("narrative" in o ? o : o.good);

export function dayPlan(
  input: WithLocale & {
    name?: string;
    facts: { employer: string };
    ageYears: number;
    simDay: number;
    npcs: { id: string; name: string }[];
    memory?: { days?: string[] };
  },
): AiOutput<"GenerateDayPlan"> {
  const pack = storyPack(input);
  const { simDay } = input;
  const name = input.name || "them";
  const phase = phaseForAge(input.ageYears);
  const track = trackFor(pack, input.facts.employer);
  const npcIds = new Map(input.npcs.map((n) => [n.name, n.id]));
  const days = pack.days[phase];
  const crossroads = pack.crossroads[phase];
  const notable = pack.notable[phase];
  const event = notable[simDay % notable.length]!;

  // Do not bring back a dilemma the character faced in the last few days.
  const recent = input.memory?.days ?? [];
  const seenRecently = (c: Crossroad) => c.options.some((o) => recent.some((line) => line.includes(o.label)));
  const order = crossroads.map((_, i) => crossroads[(simDay + i) % crossroads.length]!);
  const fresh = order.filter((c) => !seenRecently(c));
  const chosen = [...fresh, ...order.filter((c) => !fresh.includes(c))].slice(0, 2);

  const asPlanned = (c: Crossroad, atMin: number): AiOutput<"GenerateDayPlan">["decisions"][number] => {
    const npcId = npcIds.get(c.presenter);
    const presenter: Presenter =
      c.presenter === "phone" || c.presenter === "letter" || c.presenter === "self"
        ? { kind: c.presenter }
        : npcId
          ? { kind: "npc", npcId }
          : { kind: "self" };
    const alone = plainOutcome(c.outcomes[c.defaultOptionId]!);
    const defaultOutcome: DefaultOutcome = {
      narrative: alone.narrative(name),
      statDeltas: alone.statDeltas,
      npcAffinityDeltas: affinityDeltas(alone, npcIds),
      statusEffect: alone.effect ?? null,
    };
    return {
      atMin,
      expiresAfterMin: c.expiresAfterMin,
      prompt: c.prompt(name, track),
      options: c.options,
      defaultOptionId: c.defaultOptionId,
      presenter,
      line: c.line(name, track),
      defaultOutcome,
    };
  };

  return {
    blocks: buildDay(days[simDay % days.length]!, track, npcIds),
    notableEvents: [
      {
        atMin: 800 + (simDay % 4) * 45,
        title: event.title(track),
        importance: event.importance,
        statDeltas: event.statDeltas,
        text: event.text(name, track),
      },
    ],
    decisions: [asPlanned(chosen[0]!, 600), asPlanned(chosen[1]!, 1110)],
  };
}

// ---------------------------------------------------------------------------
// 4.4 Consequences
// ---------------------------------------------------------------------------

const optionsKey = (options: { label: string }[]) => options.map((o) => o.label).join("|");
const BY_OPTIONS = new Map(
  Object.values(STORY_PACKS).flatMap((pack) =>
    Object.values(pack.crossroads)
      .flat()
      .map((c) => [optionsKey(c.options), c] as const),
  ),
);

const affinityDeltas = (outcome: Outcome, npcIdByName: Map<string, string>) =>
  Object.entries(outcome.people ?? {})
    .map(([npcName, delta]) => ({ npcId: npcIdByName.get(npcName) ?? "", delta }))
    .filter((d) => d.npcId);

function toConsequence(
  outcome: Outcome,
  name: string,
  npcIdByName: Map<string, string>,
  fatal: boolean,
  narrative?: string,
): DecisionConsequence {
  return {
    narrative: narrative ?? outcome.narrative(name),
    statDeltas: outcome.statDeltas,
    npcAffinityDeltas: affinityDeltas(outcome, npcIdByName),
    factChanges: outcome.facts?.(name) ?? {},
    healthRiskDelta: outcome.healthRisk ?? 0,
    fatal,
    statusEffect: fatal ? null : (outcome.effect ?? null),
  };
}

export function resolveDecision(
  input: WithLocale & {
    name?: string;
    state: { needs: { energy: number }; money: number };
    npcs?: { id: string; name: string }[];
    decision: { prompt: string; options: DecisionOption[] };
    chosenOptionId: string;
  },
): DecisionConsequence {
  const name = input.name || "They";
  const option = input.decision.options.find((o) => o.id === input.chosenOptionId)!;
  const npcIds = new Map((input.npcs ?? []).map((n) => [n.name, n.id]));
  // MOCK_HIGH_RISK=fatal makes every high-risk choice end the life, for demo walkthroughs and tests.
  const forcedFatal = process.env.MOCK_HIGH_RISK === "fatal" && option.risk === "high";

  const authored = BY_OPTIONS.get(optionsKey(input.decision.options))?.outcomes[option.id];
  if (!authored) return genericOutcome(name, option, forcedFatal, packFor(input.locale?.code).moneyScale);

  if ("narrative" in authored) return toConsequence(authored, name, npcIds, false);

  // The same dilemma can come round again; the outcome depends on the state they are in.
  const rng = seededRng(input.decision.prompt, option.id, Math.round(input.state.money), Math.round(input.state.needs.energy));
  const roll = rng();
  const fatalChance = authored.fatalChance ?? 0;
  if (authored.fatalNarrative && (forcedFatal || roll < fatalChance)) {
    return toConsequence(authored.bad, name, npcIds, true, authored.fatalNarrative(name));
  }
  return toConsequence(roll < fatalChance + authored.badChance ? authored.bad : authored.good, name, npcIds, false);
}

/** For decisions that did not come from a story pack (the static fallback pool). */
function genericOutcome(name: string, option: DecisionOption, forcedFatal: boolean, moneyScale: number): DecisionConsequence {
  if (option.risk === "high") {
    return {
      narrative: forcedFatal
        ? `"${option.label}" went terribly wrong. There was no time to react, and nothing anyone could have done.`
        : `${name} went through with it. It was reckless, it hurt, and it left a mark that took weeks to fade.`,
      statDeltas: { health: -18, mood: -6, energy: -10 },
      npcAffinityDeltas: [],
      factChanges: {},
      healthRiskDelta: 0.06,
      fatal: forcedFatal,
    };
  }
  return {
    narrative: `${name} chose to ${option.label.charAt(0).toLowerCase()}${option.label.slice(1)}, and life rearranged itself around the decision.`,
    statDeltas: option.risk === "medium" ? { mood: 6, energy: -6, money: 80 * moneyScale } : { mood: 4 },
    npcAffinityDeltas: [],
    factChanges: {},
    healthRiskDelta: 0,
    fatal: false,
  };
}

// ---------------------------------------------------------------------------
// 4.3 Narration
// ---------------------------------------------------------------------------

export function narrate(
  input: WithLocale & {
    name?: string;
    events: { id: string; title: string; activityType: string | null; withNpcs: string[] }[];
  },
): AiOutput<"NarrateMoment"> {
  const pack = storyPack(input);
  const name = input.name || "They";
  return {
    narratives: input.events.map((e) => {
      const pool = (e.activityType && pack.narration[e.activityType]) || ["{n} takes it in, and the day moves on."];
      const line = pool[Math.floor(seededRng(e.id)() * pool.length)]!.replaceAll("{n}", name);
      const company = e.withNpcs.length ? ` ${e.withNpcs.map(first).join(" and ")} ${e.withNpcs.length > 1 ? "are" : "is"} there too.` : "";
      return { id: e.id, text: `${line}${company}` };
    }),
  };
}

// ---------------------------------------------------------------------------
// 4.5 Recap
// ---------------------------------------------------------------------------

export function recap(
  input: WithLocale & {
    name?: string;
    ageYears?: number;
    fromSimDay: number;
    toSimDay: number;
    stateBefore: { needs: { health: number; mood: number }; money: number };
    stateAfter: { needs: { health: number; mood: number }; money: number };
    resolvedEvents: { simDay: number; title: string }[];
  },
): AiOutput<"GenerateRecap"> {
  const name = input.name || "They";
  const text = storyPack(input).recap[phaseForAge(input.ageYears ?? 25)];
  const days = input.toSimDay - input.fromSimDay + 1;
  const threshold = 500 * packFor(input.locale?.code).moneyScale;

  const highlights = input.resolvedEvents.slice(-4).map((e) => ({
    simDay: e.simDay,
    title: e.title,
    text: e.title.startsWith("Decided alone")
      ? `Nobody was there to ask, so ${name} made the call alone and has been living with it since.`
      : e.title.startsWith("Chose")
        ? `A choice that is still playing out.`
        : `${name} is still thinking about it.`,
  }));
  for (let i = 0; highlights.length < 3; i++) {
    const f = text.filler[i]!;
    highlights.push({ simDay: Math.min(input.toSimDay, input.fromSimDay + i), title: f.title, text: f.text(name) });
  }

  const money = input.stateAfter.money - input.stateBefore.money;
  const health = input.stateAfter.needs.health - input.stateBefore.needs.health;
  const drift =
    health <= -10
      ? `${name} is in worse shape than when you left.`
      : money >= threshold
        ? `${name} is a little better off than when you left.`
        : money <= -threshold
          ? `Money has been tight while you were gone.`
          : `Life kept its shape while you were gone.`;

  return {
    headline: text.headline(name, days),
    highlights: [...highlights, { simDay: input.toSimDay, title: "Where things stand", text: drift }].slice(0, 5),
    weekMemories: [text.memory(name)],
  };
}

// ---------------------------------------------------------------------------
// 4.6 Obituary
// ---------------------------------------------------------------------------

export function obituary(
  input: WithLocale & {
    name: string;
    facts: LifeFacts;
    ageAtDeath: number;
    causeOfDeath: { category: string; description: string };
    topEvents: { ageYears: number; title: string }[];
    npcs: { name: string; role: string; affinity: number }[];
    decisionsMade: number;
  },
): AiOutput<"GenerateObituary"> {
  const { name, facts, ageAtDeath } = input;
  const byRole = (role: string) => input.npcs.find((n) => n.role === role);
  const partner = byRole("partner");
  const friend = byRole("friend") ?? input.npcs[0];
  const rival = byRole("rival");
  const closest = [...input.npcs].sort((a, b) => b.affinity - a.affinity)[0];

  const text = storyPack(input).obituary({
    name,
    age: ageAtDeath,
    phase: phaseForAge(ageAtDeath),
    facts,
    causeDescription: input.causeOfDeath.description,
    partner: partner ? first(partner.name) : undefined,
    friend: friend?.name,
    reconciled: Boolean(rival && rival.affinity > 20),
    decisionsMade: input.decisionsMade,
  });

  const chosen = input.topEvents.filter((e) => e.title.startsWith("Chose:"));
  const highlights = input.topEvents.slice(0, 5).map((e) => ({
    ageYears: e.ageYears,
    title: e.title.replace(/^Chose: /, "").replace(/^Decided alone: /, ""),
    text: e.title.startsWith("Chose:")
      ? `At ${e.ageYears}, a choice made on purpose.`
      : e.title.startsWith("Decided alone")
        ? `At ${e.ageYears}, a call made with nobody watching.`
        : `At ${e.ageYears}, and remembered long after.`,
  }));
  if (highlights.length === 0) highlights.push({ ageYears: ageAtDeath, ...text.emptyHighlight });

  return {
    headline: text.headline,
    obituary: text.obituary,
    highlights,
    stats: {
      yearsLived: ageAtDeath,
      careers: [facts.occupation],
      closestPerson: closest?.name ?? "No one in particular",
      biggestRisk: chosen[0]?.title.replace(/^Chose: /, "") ?? text.defaultRisk,
    },
    legacyHook: text.legacyHook,
  };
}
