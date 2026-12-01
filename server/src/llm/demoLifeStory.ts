import {
  blocksCoverDay,
  isProfession,
  packFor,
  professionMoney,
  type AiOutput,
  type DecisionConsequence,
  type DecisionOption,
  type DefaultOutcome,
  type GenerateLifeStoryOutput,
  type LifeFacts,
  type PlanBlock,
  type Presenter,
  type Profession,
} from "@sim/shared";
import { confidantIn, isLoanDecision, loanOutcome } from "../engine/loan";
import { seededRng } from "../engine/rng";
import { GLOBAL_PACK } from "./packs/global";
import { INDIA_PACK } from "./packs/india";
import { first, type Career, type Crossroad, type Outcome, type Phase, type Seg, type StoryPack, type Track } from "./packs/types";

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

const careersOf = (pack: StoryPack): Career[] => Object.values(pack.careers ?? {});

/** The career a life belongs to, recognised by its employer. Undefined for the pack's own arc. */
const careerOf = (pack: StoryPack, employer: string): Career | undefined => careersOf(pack).find((c) => c.track.employer === employer);

const trackFor = (pack: StoryPack, employer: string): Track =>
  careerOf(pack, employer)?.track ?? pack.tracks.find((t) => t.employer === employer) ?? pack.tracks[0]!;

/** The days, dilemmas and events for a life: the career's own while it is young, the pack's shared arc after that. */
function chapterOf(pack: StoryPack, employer: string, phase: Phase) {
  const career = phase === "early" ? careerOf(pack, employer) : undefined;
  return {
    days: career?.days ?? pack.days[phase],
    crossroads: career?.crossroads ?? pack.crossroads[phase],
    notable: career?.notable ?? pack.notable[phase],
  };
}

/** Other job titles for a re-roll, so a second draft of the same profession is a different life. */
const REROLL_TITLES: Record<Profession, string[]> = {
  student: ["Second-year commerce student", "Second-year design student"],
  teacher: ["Primary school teacher", "High school science teacher"],
  doctor: ["Junior resident, paediatrics", "Junior resident, emergency medicine"],
  scientist: ["Junior research fellow, materials", "Junior research fellow, ecology"],
  construction: ["Junior site engineer, metro works", "Junior site engineer, housing"],
  designer: ["Junior brand designer", "Junior product designer"],
};

// ---------------------------------------------------------------------------
// 4.1 Life story
// ---------------------------------------------------------------------------

export function lifeStory(
  input: WithLocale & {
    name: string;
    startAgeYears: number;
    traits: { ambition: number; sociability: number; healthHabits: number; interests: string[]; background: string };
    variant?: number;
    profession?: { key: string } | null;
  },
): GenerateLifeStoryOutput {
  const pack = storyPack(input);
  const { name, startAgeYears, traits } = input;
  const variant = input.variant ?? 0;
  const phase = phaseForAge(startAgeYears);
  // With a profession the work is fixed and a re-roll changes the post, the city and the pastime.
  // Without one (older callers) a re-roll moves to the pack's next line of work.
  const profession = isProfession(input.profession?.key) ? input.profession.key : null;
  const career = profession ? pack.careers?.[profession] : undefined;
  const base = career?.track ?? (profession ? pack.tracks[0]! : pack.tracks[variant % pack.tracks.length]!);
  const titles = profession ? REROLL_TITLES[profession] : [];
  const track: Track =
    profession && variant > 0 && phase === "early" ? { ...base, jobs: { ...base.jobs, early: titles[(variant - 1) % titles.length]! } } : base;
  const told = phase === "early" ? career : undefined;
  const context = {
    name,
    age: startAgeYears,
    track,
    city: pack.cities[variant % pack.cities.length]!,
    interest: traits.interests[variant % traits.interests.length] ?? "Reading",
    background: traits.background,
    ambitious: traits.ambition >= 4,
  };

  const packFacts = pack.facts(phase, context);
  const facts: LifeFacts = told
    ? {
        ...packFacts,
        home: told.home ?? packFacts.home,
        routines: told.routines?.(context) ?? packFacts.routines,
        goals: told.goals?.(context) ?? packFacts.goals,
        fears: told.fears ?? packFacts.fears,
      }
    : packFacts;

  return {
    backstory: (told?.backstory ?? pack.backstory[phase])(context),
    facts,
    chapter: pack.chapters[phase],
    npcs: told?.npcs ?? pack.npcs[phase],
    initialState: {
      needs: {
        energy: phase === "mid" ? 62 : 80,
        hunger: 70,
        mood: phase === "mid" ? 58 : 70,
        health: { early: 88, mid: 76, late: 68 }[phase] + (traits.healthHabits - 3) * 3,
        social: Math.min(90, 30 + traits.sociability * 10),
      },
      // A chosen profession sets the first bank balance; later starts use the pack's own.
      money: profession && phase === "early" ? professionMoney(profession, pack.code).startingMoney : pack.startingMoney[phase],
    },
    routineTemplate: buildDay((told?.days ?? pack.days[phase])[0]!, context.track, new Map()),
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
  const authored: [string, Seg[][], Track][] = [
    ...Object.entries(pack.days).map(([phase, days]): [string, Seg[][], Track] => [phase, days, pack.tracks[0]!]),
    ...Object.entries(pack.careers ?? {}).map(([key, career]): [string, Seg[][], Track] => [key, career.days ?? [], career.track]),
  ];
  for (const [label, days, track] of authored) {
    days.forEach((segs, i) => {
      if (!blocksCoverDay(buildDay(segs, track, new Map()))) {
        throw new Error(`story pack ${pack.code}: ${label} day ${i} does not cover 0-1440 minutes`);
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
    memory?: { days?: string[]; recentChoices?: string[] };
    profession?: { key: string } | null;
  },
): AiOutput<"GenerateDayPlan"> {
  const pack = storyPack(input);
  const { simDay } = input;
  const name = input.name || "them";
  const phase = phaseForAge(input.ageYears);
  const track = trackFor(pack, input.facts.employer);
  const npcIds = new Map(input.npcs.map((n) => [n.name, n.id]));
  const { days, crossroads, notable } = chapterOf(pack, input.facts.employer, phase);
  const event = notable[simDay % notable.length]!;

  // Do not bring back a dilemma the character faced in the last few days.
  // One crossroads a day, and never one the character has faced in the last week: the
  // rotation moves on a place each day and skips anything in their recent memory.
  const recent = [...(input.memory?.days ?? []), ...(input.memory?.recentChoices ?? [])];
  const seenRecently = (c: Crossroad) => c.options.some((o) => recent.some((line) => line.includes(o.label)));
  const order = crossroads.map((_, i) => crossroads[(simDay + i) % crossroads.length]!);
  const fresh = order.filter((c) => !seenRecently(c));
  // The first morning starts with something light: nothing high-risk in the opening hour.
  const gentle = (c: Crossroad) => c.options.every((o) => o.risk !== "high");
  // If the whole pool is on cooldown, take the one faced longest ago (memory runs oldest to newest).
  const lastSeen = (c: Crossroad) => Math.max(...c.options.map((o) => recent.reduce((last, line, i) => (line.includes(o.label) ? i : last), -1)));
  const pool = fresh.length ? fresh : [...order].sort((a, b) => lastSeen(a) - lastSeen(b));
  const todays = (simDay === 0 ? pool.find(gentle) : undefined) ?? pool[0]!;
  // Day one: about an hour after waking. After that, mornings and evenings in turn.
  const atMin = simDay === 0 ? 525 : simDay % 2 === 0 ? 600 : 1110;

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
    decisions: [asPlanned(todays, atMin)],
  };
}

// ---------------------------------------------------------------------------
// 4.4 Consequences
// ---------------------------------------------------------------------------

const optionsKey = (options: { label: string }[]) => options.map((o) => o.label).join("|");
const BY_OPTIONS = new Map(
  Object.values(STORY_PACKS).flatMap((pack) =>
    [...Object.values(pack.crossroads).flat(), ...careersOf(pack).flatMap((c) => c.crossroads ?? [])].map((c) => [optionsKey(c.options), c] as const),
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
    npcs?: { id: string; name: string; role?: string }[];
    decision: { prompt: string; options: DecisionOption[] };
    chosenOptionId: string;
  },
): DecisionConsequence {
  const name = input.name || "They";
  const option = input.decision.options.find((o) => o.id === input.chosenOptionId)!;
  const npcIds = new Map((input.npcs ?? []).map((n) => [n.name, n.id]));
  // MOCK_HIGH_RISK=fatal makes every high-risk choice end the life, for demo walkthroughs and tests.
  const forcedFatal = process.env.MOCK_HIGH_RISK === "fatal" && option.risk === "high";

  if (isLoanDecision(input.decision.options)) {
    const family = (input.npcs ?? []).find((n) => n.role === "family") ?? null;
    const friend = confidantIn(input.decision.options);
    const confidant = friend ? ((input.npcs ?? []).find((n) => n.name.split(" ")[0] === friend) ?? null) : null;
    return loanOutcome(option.id, name, input.locale?.code, family, confidant);
  }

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
