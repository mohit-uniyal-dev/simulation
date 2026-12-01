import type { AiContractName, AiOutput, GenerateLifeStoryOutput, PlanBlock } from "@sim/shared";
import { DECISION_POOL } from "../engine/content";
import { seededRng } from "../engine/rng";
import type { LlmProvider, LlmRequest, LlmResponse } from "./provider";

/** Deterministic stand-in for the real model. Needs no key and costs nothing. */
export class MockProvider implements LlmProvider {
  readonly name = "mock";

  async complete(req: LlmRequest): Promise<LlmResponse> {
    const input = req.input as any;
    const builders: Record<AiContractName, (i: any) => unknown> = {
      GenerateLifeStory: mockLifeStory,
      GenerateDayPlan: mockDayPlan,
      NarrateMoment: mockNarrate,
      ResolveDecision: mockResolve,
      GenerateRecap: mockRecap,
      GenerateObituary: mockObituary,
      SummarizeMemory: (i) => ({ summary: i.items.join(" ") }),
    };
    return { text: JSON.stringify(builders[req.contract](input)) };
  }
}

const block = (
  startMin: number,
  endMin: number,
  activityType: PlanBlock["activityType"],
  location: string,
  sceneKey: PlanBlock["sceneKey"],
  note = "",
  withNpcIds: string[] = [],
): PlanBlock => ({ startMin, endMin, activityType, location, sceneKey, withNpcIds, note });

function weekday(employer: string, evening: PlanBlock[]): PlanBlock[] {
  return [
    block(0, 420, "sleep", "home", "home_bedroom_sleep"),
    block(420, 450, "hygiene", "home", "home_bathroom_hygiene"),
    block(450, 495, "eat", "home", "home_kitchen_eat", "Breakfast"),
    block(495, 540, "commute", "city transit", "commute_transit"),
    block(540, 780, "work", employer, "office_desk_work"),
    block(780, 840, "eat", "corner restaurant", "restaurant_eat", "Lunch"),
    block(840, 1050, "work", employer, "office_desk_work"),
    block(1050, 1095, "commute", "city transit", "commute_transit"),
    ...evening,
    block(1350, 1440, "sleep", "home", "home_bedroom_sleep"),
  ];
}

function mockLifeStory(input: {
  name: string;
  startAgeYears: number;
  traits: { ambition: number; sociability: number; interests: string[]; background: string };
  variant?: number;
}): GenerateLifeStoryOutput {
  const { name, startAgeYears, traits } = input;
  const variant = input.variant ?? 0;
  const interest = traits.interests[variant % traits.interests.length] ?? "reading";
  const ambitious = traits.ambition >= 4;
  const jobs = ambitious
    ? [
        ["Junior product designer", "Northwind Studio"],
        ["Trainee architect", "Halden & Rowe"],
        ["Assistant producer", "Tidewater Radio"],
      ]
    : [
        ["Bookshop assistant", "Paper Lantern Books"],
        ["Barista", "Blue Door Cafe"],
        ["Museum guide", "The Maritime Museum"],
      ];
  const [occupation, employer] = jobs[variant % jobs.length] as [string, string];
  const city = ["Harbour City", "Stonebridge", "Port Elara"][variant % 3]!;
  const home = [
    "A one-bedroom flat above a bakery",
    "A shared house with a wild garden",
    "A top-floor studio by the tram line",
  ][variant % 3]!;

  return {
    backstory:
      `${name} is ${startAgeYears} and has just settled into ${home.toLowerCase()} in ${city}. ` +
      `${traits.background} Work as a ${occupation.toLowerCase()} at ${employer} pays the rent, ` +
      `but ${interest} is what ${name} thinks about on the commute home. ` +
      `An old friend, Priya, lives two streets away, and a careful manager, Mr. Okafor, ` +
      `is still deciding what to make of the newest hire. ` +
      `${name} wants this to be the year things start moving.`,
    facts: {
      occupation,
      employer,
      home,
      city,
      routines: ["Morning coffee at the window", `Evening ${interest}`],
      goals: [ambitious ? "Earn a promotion within the year" : "Save enough for a long trip"],
      fears: ["Losing touch with old friends"],
    },
    chapter: `A fresh start in ${city}`,
    npcs: [
      { name: "Priya Nair", role: "friend", affinity: 60, summary: "Childhood friend who lives nearby." },
      { name: "Daniel Okafor", role: "colleague", affinity: 10, summary: "Careful, demanding manager." },
      { name: "Elena", role: "family", affinity: 70, summary: "Mother. Calls every weekend." },
    ],
    initialState: {
      needs: { energy: 80, hunger: 70, mood: 70, health: 85, social: traits.sociability * 15 },
      money: 1200,
    },
    routineTemplate: weekday(employer, [
      block(1095, 1155, "exercise", "gym", "gym_workout"),
      block(1155, 1215, "eat", "home", "home_kitchen_eat", "Dinner"),
      block(1215, 1350, "leisure", "home", "home_living_leisure", interest),
    ]),
    portraitPrompt: `Warm illustrated portrait of ${name}, age ${startAgeYears}, soft lighting, friendly expression.`,
  };
}

function mockDayPlan(input: {
  facts: { employer: string };
  simDay: number;
  npcs: { id: string; name: string; role: string }[];
}): AiOutput<"GenerateDayPlan"> {
  const { simDay, npcs } = input;
  const friend = npcs.find((n) => n.role === "friend") ?? npcs[0];
  const friendIds = friend ? [friend.id] : [];
  const evenings: PlanBlock[][] = [
    [
      block(1095, 1155, "exercise", "gym", "gym_workout"),
      block(1155, 1215, "eat", "home", "home_kitchen_eat", "Dinner"),
      block(1215, 1350, "leisure", "home", "home_living_leisure"),
    ],
    [
      block(1095, 1170, "eat", "corner restaurant", "restaurant_eat", "Dinner out"),
      block(1170, 1290, "socialize", "Blue Door Cafe", "cafe_social", friend ? `Coffee with ${friend.name}` : "", friendIds),
      block(1290, 1350, "rest", "home", "home_living_leisure"),
    ],
    [
      block(1095, 1140, "shopping", "market", "shop_groceries"),
      block(1140, 1200, "eat", "home", "home_kitchen_eat", "Dinner"),
      block(1200, 1260, "chores", "home", "home_chores"),
      block(1260, 1350, "leisure", "riverside park", "park_walk", "Evening walk"),
    ],
  ];
  const first = DECISION_POOL[simDay % DECISION_POOL.length]!;
  const second = DECISION_POOL[(simDay + 1) % DECISION_POOL.length]!;
  return {
    blocks: weekday(input.facts.employer || "the office", evenings[simDay % evenings.length]!),
    notableEvents: [
      {
        atMin: 800,
        title: simDay % 2 ? "Overheard good news about the team budget" : "Got stuck in a long, pointless meeting",
        importance: 2,
        statDeltas: { mood: simDay % 2 ? 4 : -4 },
      },
    ],
    decisions: [
      { atMin: 600, ...first },
      { atMin: 1110, ...second },
    ],
  };
}

function mockNarrate(input: {
  facts: { city: string };
  events: { id: string; title: string; location: string }[];
}): AiOutput<"NarrateMoment"> {
  return {
    narratives: input.events.map((e) => ({
      id: e.id,
      text: `${e.title}. Another small piece of an ordinary day in ${input.facts.city}, and it suits the mood.`,
    })),
  };
}

function mockResolve(input: {
  decision: { prompt: string; options: { id: string; label: string; risk: string }[] };
  chosenOptionId: string;
}): AiOutput<"ResolveDecision"> {
  const option = input.decision.options.find((o) => o.id === input.chosenOptionId)!;
  const r = seededRng(input.decision.prompt, option.id)();
  if (option.risk === "high") {
    // MOCK_HIGH_RISK=fatal makes every high-risk choice end the life, for demo walkthroughs.
    const forcedFatal = process.env.MOCK_HIGH_RISK === "fatal";
    const bad = forcedFatal || r < 0.5;
    return {
      narrative: forcedFatal
        ? `"${option.label}" went terribly wrong. There was no time to react, and nothing anyone could have done.`
        : bad
        ? `"${option.label}" went badly. It ended with a hard landing, a sore week and a lesson learned the painful way.`
        : `"${option.label}" paid off. It was reckless and exhilarating, and it worked out this time.`,
      statDeltas: bad ? { health: -20, mood: -10, energy: -10 } : { mood: 15, energy: -10 },
      npcAffinityDeltas: [],
      factChanges: {},
      healthRiskDelta: bad ? 0.1 : 0.02,
      fatal: forcedFatal || r < 0.1,
    };
  }
  return {
    narrative: `"${option.label}" turned out to be a reasonable call, and life adjusted around it.`,
    statDeltas: option.risk === "medium" ? { mood: 6, energy: -6, money: 80 } : { mood: 4 },
    npcAffinityDeltas: [],
    factChanges: {},
    healthRiskDelta: 0,
    fatal: false,
  };
}

function mockRecap(input: {
  facts: { occupation: string; city: string };
  fromSimDay: number;
  toSimDay: number;
  resolvedEvents: { simDay: number; title: string }[];
}): AiOutput<"GenerateRecap"> {
  const days = input.toSimDay - input.fromSimDay + 1;
  const highlights = input.resolvedEvents.slice(-5).map((e) => ({
    simDay: e.simDay,
    title: e.title,
    text: `${e.title}. It left a mark on the days that followed.`,
  }));
  const filler = [
    { title: "Work carried on", text: `The days as a ${input.facts.occupation.toLowerCase()} kept their usual rhythm.` },
    { title: "Evenings at home", text: "Most evenings were quiet: dinner, a little rest, an early night." },
    { title: `Life in ${input.facts.city}`, text: "The city kept moving, and so did the routine." },
  ];
  for (let i = 0; highlights.length < 3; i++) {
    highlights.push({ simDay: input.fromSimDay + i, ...filler[i]! });
  }
  return {
    headline: `${days} days passed while you were away`,
    highlights,
    weekMemories: [
      `Days ${input.fromSimDay}-${input.toSimDay}: ` +
        (input.resolvedEvents.length
          ? input.resolvedEvents.slice(-3).map((e) => e.title).join("; ")
          : "a steady, uneventful stretch."),
    ],
  };
}

function mockObituary(input: {
  name: string;
  facts: { occupation: string; city: string; goals: string[] };
  ageAtDeath: number;
  causeOfDeath: { description: string };
  topEvents: { ageYears: number; title: string }[];
  npcs: { name: string }[];
}): AiOutput<"GenerateObituary"> {
  const { name, facts, ageAtDeath } = input;
  const highlights = input.topEvents.slice(0, 5).map((e) => ({
    ageYears: e.ageYears,
    title: e.title,
    text: `At ${e.ageYears}: ${e.title.toLowerCase()}.`,
  }));
  if (highlights.length === 0) {
    highlights.push({ ageYears: ageAtDeath, title: "A quiet life", text: "A life of small, steady days." });
  }
  return {
    headline: `${name}, ${ageAtDeath}, of ${facts.city}`,
    obituary:
      `${name} of ${facts.city} has died at the age of ${ageAtDeath}. ${input.causeOfDeath.description} ` +
      `${name} worked as a ${facts.occupation.toLowerCase()} and was known for showing up, day after day, ` +
      `for the people and the work that mattered. Friends remember someone who wanted to ` +
      `${(facts.goals[0] ?? "live well").toLowerCase()}, and who kept at it through ordinary weeks and hard ones. ` +
      `${name} is remembered by ${input.npcs.map((n) => n.name).slice(0, 3).join(", ") || "those who knew them"}.`,
    highlights,
    stats: {
      yearsLived: ageAtDeath,
      careers: [facts.occupation],
      closestPerson: input.npcs[0]?.name ?? "No one in particular",
      biggestRisk: "Starting over in a new city",
    },
    legacyHook: `${name} left behind a half-finished plan to ${(facts.goals[0] ?? "see the world").toLowerCase()}.`,
  };
}
