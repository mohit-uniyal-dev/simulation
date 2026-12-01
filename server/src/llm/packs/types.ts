import type {
  DecisionOption,
  EffectRequest,
  GenerateLifeStoryOutput,
  LifeFacts,
  PlanBlock,
  Profession,
  StatDeltas,
} from "@sim/shared";

/**
 * A story pack is one complete, hand-written life for the keyless provider, set in one
 * country. Each locale has its own pack with its own cast, days, crossroads and voice.
 * demoLifeStory.ts turns a pack into answers for every AI contract.
 */

export type Phase = "early" | "mid" | "late";

/** A career the same story can be told through. Re-rolls pick the next one. */
export interface Track {
  employer: string;
  /** What the workplace is called in a sentence: "studio", "newsroom", "kitchen". */
  workplace: string;
  workScene: PlanBlock["sceneKey"];
  jobs: Record<Phase, string>;
  sideGig: string;
  bigJob: string;
  firstWin: string;
}

/** One block of a day: minutes, then what, where, which scene, a caption, thoughts, and who is there. */
export type Seg = [
  minutes: number,
  activityType: PlanBlock["activityType"],
  location: string,
  sceneKey: PlanBlock["sceneKey"] | "WORK",
  note?: string,
  thoughts?: string[],
  withNames?: string[],
];

export interface Outcome {
  narrative: (n: string) => string;
  /** Money is in the pack's own currency. */
  statDeltas: StatDeltas;
  /** Affinity changes by NPC name. */
  people?: Record<string, number>;
  facts?: (n: string) => Partial<LifeFacts>;
  healthRisk?: number;
  /** A status effect to leave on the character. When absent, one may be derived from the deltas. */
  effect?: EffectRequest;
}

/** A gamble: usually `good`, sometimes `bad`, and for high-risk options occasionally fatal. */
export interface Gamble {
  good: Outcome;
  bad: Outcome;
  badChance: number;
  fatalChance?: number;
  fatalNarrative?: (n: string) => string;
}

export interface Crossroad {
  prompt: (n: string, t: Track) => string;
  /** Who brings it up: the full name of someone in the cast, or "phone", "letter" or "self". */
  presenter: string;
  /** What they say, in their own voice, at most 90 characters. */
  line: (n: string, t: Track) => string;
  expiresAfterMin: number;
  options: DecisionOption[];
  defaultOptionId: string;
  outcomes: Record<string, Outcome | Gamble>;
}

export interface NotableEvent {
  title: (t: Track) => string;
  /** One sentence for the diary. */
  text: (n: string, t: Track) => string;
  importance: number;
  statDeltas: StatDeltas;
}

export interface StoryContext {
  name: string;
  age: number;
  track: Track;
  city: string;
  interest: string;
  background: string;
  ambitious: boolean;
}

export interface ObituaryContext {
  name: string;
  age: number;
  phase: Phase;
  facts: LifeFacts;
  causeDescription: string;
  /** First names, when those people exist in this life. */
  partner?: string;
  friend?: string;
  reconciled: boolean;
  decisionsMade: number;
}

export interface StoryPack {
  /** Locale code this pack belongs to. */
  code: string;
  tracks: Track[];
  /** Starter professions with their own early-phase story. The designer is the pack’s own arc. */
  careers?: Partial<Record<Profession, Career>>;
  /** Cities by re-roll variant. */
  cities: string[];
  /** Every name the days and crossroads refer to must appear in `npcs` for the phase. */
  npcs: Record<Phase, GenerateLifeStoryOutput["npcs"]>;
  chapters: Record<Phase, string>;
  startingMoney: Record<Phase, number>;
  backstory: Record<Phase, (c: StoryContext) => string>;
  facts: (phase: Phase, c: StoryContext) => LifeFacts;
  portraitPrompt: (c: StoryContext, phase: Phase) => string;
  /** Three distinct days per phase. `{employer}` and `{workplace}` are filled in from the track. */
  days: Record<Phase, Seg[][]>;
  notable: Record<Phase, NotableEvent[]>;
  crossroads: Record<Phase, Crossroad[]>;
  /** Diary sentences per activity type; `{n}` is the character's name. */
  narration: Record<string, string[]>;
  recap: Record<
    Phase,
    {
      headline: (n: string, days: number) => string;
      filler: { title: string; text: (n: string) => string }[];
      memory: (n: string) => string;
    }
  >;
  obituary: (c: ObituaryContext) => {
    headline: string;
    obituary: string;
    legacyHook: string;
    /** Used when the life left no recorded moments. */
    emptyHighlight: { title: string; text: string };
    /** Used for "biggest risk" when the player never chose a risky option. */
    defaultRisk: string;
  };
}

export const first = (name: string) => name.split(" ")[0]!;

/**
 * A starter profession told in full for the "early" phase of a pack: its own workplace,
 * people, days and dilemmas. Later phases reuse the pack's shared arc with this career's
 * job titles. `days` and `crossroads` may be left out, and the pack's own early ones are used.
 */
export interface Career {
  track: Track;
  /** Where they live at the start, for the facts. */
  home?: string;
  backstory?: (c: StoryContext) => string;
  /** 2-4 short habits, 1-3 goals, 0-3 fears. */
  routines?: (c: StoryContext) => string[];
  goals?: (c: StoryContext) => string[];
  fears?: string[];
  /** The same five people as the pack's early cast (same names and roles), described for this career. */
  npcs?: GenerateLifeStoryOutput["npcs"];
  /** Two or three distinct days. Each must add up to 1440 minutes. */
  days?: Seg[][];
  /** Three or four dilemmas that belong to this working life. */
  crossroads?: Crossroad[];
  notable?: NotableEvent[];
}
