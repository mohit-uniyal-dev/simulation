import { z } from "zod";
import { KEEPSAKE_KINDS, TRAIT_KEYS } from "../mind";
import { DEFAULT_PROFESSION, PROFESSIONS } from "../professions";
import {
  ACTIVITY_TYPES,
  CAUSE_OF_DEATH_CATEGORIES,
  NOTIFICATION_KINDS,
  PRESENTER_KINDS,
  SCENE_KEYS,
  SIM_MINUTES_PER_DAY,
  STATUS_EFFECT_KINDS,
} from "../constants";

export const IdSchema = z.uuid();
export const TimestampSchema = z.iso.datetime({ offset: true });
export const ActivityTypeSchema = z.enum(ACTIVITY_TYPES);
export const SceneKeySchema = z.enum(SCENE_KEYS);

const scale = z.number().int().min(1).max(5);
const need = z.number().min(0).max(100);

// ---------- User ----------

export const NotificationPrefsSchema = z.object({
  enabled: z.boolean().default(true),
  quietHours: z
    .object({ start: z.string(), end: z.string() })
    .default({ start: "22:00", end: "08:00" }),
  maxPerDay: z.number().int().min(0).max(20).default(4),
});

export const UserSchema = z.object({
  id: IdSchema,
  authProvider: z.string(),
  authSubject: z.string(),
  timezone: z.string(),
  notificationPrefs: NotificationPrefsSchema,
  activeCharacterId: IdSchema.nullable(),
  createdAt: TimestampSchema,
});

// ---------- Character ----------

export const TraitsSchema = z.object({
  temperament: scale,
  ambition: scale,
  sociability: scale,
  riskTolerance: scale,
  healthHabits: scale,
  values: z.array(z.string().min(1)).min(1).max(5),
  interests: z.array(z.string().min(1)).min(1).max(8),
  background: z.string().min(1).max(300),
});

export const AvatarSchema = z.object({
  body: z.string(),
  skin: z.string(),
  hair: z.string(),
  hairColor: z.string(),
  outfit: z.string(),
  accessory: z.string().nullable().default(null),
  /** "stubble", "moustache" or "beard". */
  facialHair: z.string().nullish(),
});

export const ProfessionSchema = z.enum(PROFESSIONS);

/** `abandoned`: the player ended this life early. It is kept, but it is nobody's active character. */
export const CharacterStatusSchema = z.enum(["draft", "active", "paused", "deceased", "abandoned"]);

export const CauseOfDeathSchema = z.object({
  category: z.enum(CAUSE_OF_DEATH_CATEGORIES),
  description: z.string().min(1),
});

/** Output of GenerateObituary, stored on the character. */
export const EndingSummarySchema = z.object({
  headline: z.string().min(1),
  obituary: z.string().min(1),
  highlights: z
    .array(z.object({ ageYears: z.number().int(), title: z.string(), text: z.string() }))
    .min(1)
    .max(8),
  stats: z.object({
    yearsLived: z.number().int().min(0),
    careers: z.array(z.string()),
    closestPerson: z.string(),
    biggestRisk: z.string(),
  }),
  legacyHook: z.string(),
});

export const CharacterSchema = z.object({
  id: IdSchema,
  userId: IdSchema,
  parentCharacterId: IdSchema.nullable(),
  name: z.string().min(1).max(60),
  gender: z.string().min(1).max(30),
  startAgeYears: z.number().int().min(18).max(70),
  /** Country code of a locale pack. */
  locale: z.string().min(2).max(12).default("GLOBAL"),
  /** The work their life starts with. */
  profession: ProfessionSchema.default(DEFAULT_PROFESSION),
  traits: TraitsSchema,
  avatar: AvatarSchema,
  portraitUrl: z.string().nullable(),
  status: CharacterStatusSchema,
  simStartedAt: TimestampSchema.nullable(),
  totalPausedMs: z.number().int().min(0),
  pausedAt: TimestampSchema.nullable(),
  rerollsUsed: z.number().int().min(0),
  diedAtSimMinutes: z.number().int().nullable(),
  causeOfDeath: CauseOfDeathSchema.nullable(),
  endingSummary: EndingSummarySchema.nullable(),
});

// ---------- Plan blocks (shared by routine templates and day plans) ----------

export const PlanBlockSchema = z
  .object({
    startMin: z.number().int().min(0).max(SIM_MINUTES_PER_DAY),
    endMin: z.number().int().min(0).max(SIM_MINUTES_PER_DAY),
    activityType: ActivityTypeSchema,
    location: z.string().min(1),
    sceneKey: SceneKeySchema,
    withNpcIds: z.array(z.string()).default([]),
    note: z.string().default(""),
    /** Up to three short first-person lines the character might think during this block. */
    thoughts: z.array(z.string().min(1).max(90)).max(3).default([]),
  })
  .refine((b) => b.endMin > b.startMin, "endMin must be after startMin");

/** Blocks must start at 0, end at 1440, and be contiguous. */
export function blocksCoverDay(blocks: { startMin: number; endMin: number }[]): boolean {
  if (blocks.length === 0) return false;
  let cursor = 0;
  for (const b of blocks) {
    if (b.startMin !== cursor) return false;
    cursor = b.endMin;
  }
  return cursor === SIM_MINUTES_PER_DAY;
}

export const DayBlocksSchema = z
  .array(PlanBlockSchema)
  .refine(blocksCoverDay, "blocks must cover 0-1440 in order with no gaps or overlaps");

// ---------- LifeStory ----------

export const LifeFactsSchema = z.object({
  occupation: z.string().min(1),
  employer: z.string(),
  home: z.string().min(1),
  city: z.string().min(1),
  routines: z.array(z.string()),
  goals: z.array(z.string()).min(1),
  fears: z.array(z.string()),
});

export const LifeStorySchema = z.object({
  characterId: IdSchema,
  backstory: z.string().min(1),
  facts: LifeFactsSchema,
  chapter: z.string().min(1),
  routineTemplate: DayBlocksSchema,
});

// ---------- Npc ----------

export const NpcRoleSchema = z.enum(["family", "partner", "friend", "colleague", "rival", "other"]);

export const NpcSchema = z.object({
  id: IdSchema,
  characterId: IdSchema,
  name: z.string().min(1),
  role: NpcRoleSchema,
  affinity: z.number().int().min(-100).max(100),
  summary: z.string(),
  alive: z.boolean(),
});

// ---------- SimState ----------

export const NeedsSchema = z.object({
  energy: need,
  hunger: need,
  mood: need,
  health: need,
  social: need,
});

/** Signed changes to needs and money. Omitted keys mean no change. */
export const StatDeltasSchema = z.object({
  energy: z.number().optional(),
  hunger: z.number().optional(),
  mood: z.number().optional(),
  health: z.number().optional(),
  social: z.number().optional(),
  money: z.number().optional(),
});

export const CurrentActivitySchema = z.object({
  type: ActivityTypeSchema,
  location: z.string(),
  sceneKey: SceneKeySchema,
  withNpcIds: z.array(z.string()),
  startedAt: z.number().int(),
  endsAt: z.number().int(),
  note: z.string().default(""),
  thoughts: z.array(z.string()).default([]),
});

// ---------- Status effects ----------

export const StatusEffectKindSchema = z.enum(STATUS_EFFECT_KINDS);

/** A visible mark a big moment leaves on the character for a while. */
export const StatusEffectSchema = z.object({
  kind: StatusEffectKindSchema,
  untilSimMinutes: z.number().int(),
  label: z.string(),
  sourceDecisionId: z.string().nullable().default(null),
});

/** An effect an outcome asks for, before it has an end time. */
export const EffectRequestSchema = z.object({
  kind: StatusEffectKindSchema,
  days: z.number().int().min(1).max(2),
});

/** One Want or one Fear. `kind` says what is checked; the other fields are its target and progress. */
export const AimSchema = z.object({
  kind: z.string(),
  text: z.string(),
  target: z.number().optional(),
  npcId: z.string().optional(),
  tier: z.number().int().optional(),
  streak: z.number().int().optional(),
  hits: z.array(z.number().int()).optional(),
});
export const AimsSchema = z.object({
  want: AimSchema,
  fear: AimSchema,
  wantsDone: z.number().int().default(0),
  fearsMet: z.number().int().default(0),
});

/** An object that has appeared in the character's room, and why. */
export const KeepsakeSchema = z.object({
  /** Unique within a life: "lamp", "photo:<npcId>". */
  key: z.string(),
  kind: z.enum(KEEPSAKE_KINDS),
  name: z.string(),
  /** The game day it arrived. */
  day: z.number().int(),
  /** What earned it, as the diary tells it. */
  from: z.string(),
});

/** Who the character has become: traits held, traits on offer, and the patterns being counted. */
export const MindSchema = z.object({
  traits: z.array(z.object({ key: z.enum(TRAIT_KEYS), name: z.string(), day: z.number().int() })).max(3),
  offers: z.array(z.enum(TRAIT_KEYS)),
  declined: z.array(z.enum(TRAIT_KEYS)),
  counts: z.object({ late: z.number().int(), hustle: z.number().int(), people: z.number().int(), pushed: z.number().int() }),
  debtSeen: z.boolean().default(false),
});

export const SimStateSchema = z.object({
  characterId: IdSchema,
  lastAdvancedSimMinutes: z.number().int().min(0),
  currentActivity: CurrentActivitySchema.nullable(),
  needs: NeedsSchema,
  money: z.number().int(),
  healthRisk: z.number().min(0).max(1),
  lowNeedsStreakDays: z.number().int().min(0),
  effects: z.array(StatusEffectSchema).default([]),
  /** Days in a row that ended with nothing in the bank. */
  debtDays: z.number().int().min(0).default(0),
  aims: AimsSchema.nullable().default(null),
  keepsakes: z.array(KeepsakeSchema).default([]),
  mind: MindSchema.nullable().default(null),
});

// ---------- DayPlan ----------

export const DayPlanSchema = z.object({
  characterId: IdSchema,
  simDay: z.number().int().min(0),
  source: z.enum(["llm", "template"]),
  blocks: DayBlocksSchema,
  createdAt: TimestampSchema,
});

// ---------- Event ----------

export const EventKindSchema = z.enum([
  "routine",
  "notable",
  "decision_result",
  "nudge_result",
  "death",
]);

export const EventSchema = z.object({
  id: IdSchema,
  characterId: IdSchema,
  simMinutes: z.number().int().min(0),
  simDay: z.number().int().min(0),
  activityType: ActivityTypeSchema.nullable(),
  sceneKey: SceneKeySchema.nullable(),
  location: z.string().nullable(),
  withNpcIds: z.array(z.string()),
  title: z.string().min(1),
  narrative: z.string().nullable(),
  statDeltas: StatDeltasSchema,
  importance: z.number().int().min(1).max(5),
  kind: EventKindSchema,
  decisionId: IdSchema.nullable(),
});

// ---------- Decision ----------

export const RiskSchema = z.enum(["low", "medium", "high"]);

export const DecisionOptionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  risk: RiskSchema,
  hint: z.string(),
});

const AffinityDeltaSchema = z.object({ npcId: z.string(), delta: z.number().int() });

export const DecisionConsequenceSchema = z.object({
  narrative: z.string().min(1),
  statDeltas: StatDeltasSchema,
  npcAffinityDeltas: z.array(AffinityDeltaSchema),
  factChanges: LifeFactsSchema.partial(),
  healthRiskDelta: z.number().min(-1).max(1),
  fatal: z.boolean(),
  statusEffect: EffectRequestSchema.nullish(),
});

/** What happens if the character decides alone. Written with the plan; never fatal. */
export const DefaultOutcomeSchema = z.object({
  narrative: z.string().min(1),
  statDeltas: StatDeltasSchema,
  npcAffinityDeltas: z.array(AffinityDeltaSchema).default([]),
  statusEffect: EffectRequestSchema.nullish(),
});

/** Who brings a decision onto the stage. */
export const PresenterSchema = z.object({
  kind: z.enum(PRESENTER_KINDS),
  npcId: z.string().nullish(),
});

export const DecisionSchema = z
  .object({
    id: IdSchema,
    characterId: IdSchema,
    simDay: z.number().int().min(0),
    prompt: z.string().min(1),
    options: z.array(DecisionOptionSchema).min(2).max(3),
    defaultOptionId: z.string(),
    presenter: PresenterSchema.default({ kind: "self" }),
    line: z.string().nullable().default(null),
    createdAtSimMinutes: z.number().int(),
    expiresAtSimMinutes: z.number().int(),
    status: z.enum(["pending", "chosen", "expired_auto"]),
    chosenOptionId: z.string().nullable(),
    consequence: DecisionConsequenceSchema.nullable(),
  })
  .refine(
    (d) => d.options.some((o) => o.id === d.defaultOptionId),
    "defaultOptionId must match one of the options",
  );

// ---------- Nudge / Memory ----------

export const NudgeSchema = z.object({
  id: IdSchema,
  characterId: IdSchema,
  text: z.string().min(1),
  createdAtSimMinutes: z.number().int(),
  outcome: z.enum(["followed", "ignored"]),
  eventId: IdSchema.nullable(),
});

export const MemorySchema = z.object({
  id: IdSchema,
  characterId: IdSchema,
  level: z.enum(["day", "week", "chapter"]),
  fromSimDay: z.number().int(),
  toSimDay: z.number().int(),
  summary: z.string().min(1),
});

// ---------- Ripple and notifications ----------

/** Everything a resolved choice changed, with names resolved, ready to show. */
export const RippleSchema = z.object({
  statDeltas: StatDeltasSchema,
  /** `tier` is set when the change carried the bond into a new tier. */
  people: z.array(z.object({ name: z.string(), delta: z.number().int(), tier: z.string().optional() })),
  effect: StatusEffectSchema.nullable().default(null),
});

export const NotificationEventSchema = z.object({
  id: IdSchema,
  characterId: IdSchema,
  kind: z.enum(NOTIFICATION_KINDS),
  title: z.string(),
  body: z.string(),
  decisionId: z.string().nullable(),
  payload: z.object({
    prompt: z.string().optional(),
    presenterName: z.string().nullish(),
    chosenLabel: z.string().optional(),
    narrative: z.string().optional(),
    ripple: RippleSchema.optional(),
  }),
  dueSimMinutes: z.number().int(),
});

// ---------- Types ----------

export type User = z.infer<typeof UserSchema>;
export type Traits = z.infer<typeof TraitsSchema>;
export type Avatar = z.infer<typeof AvatarSchema>;
export type Character = z.infer<typeof CharacterSchema>;
export type CauseOfDeath = z.infer<typeof CauseOfDeathSchema>;
export type EndingSummary = z.infer<typeof EndingSummarySchema>;
export type PlanBlock = z.infer<typeof PlanBlockSchema>;
export type LifeFacts = z.infer<typeof LifeFactsSchema>;
export type LifeStory = z.infer<typeof LifeStorySchema>;
export type Npc = z.infer<typeof NpcSchema>;
export type Needs = z.infer<typeof NeedsSchema>;
export type StatDeltas = z.infer<typeof StatDeltasSchema>;
export type CurrentActivity = z.infer<typeof CurrentActivitySchema>;
export type SimState = z.infer<typeof SimStateSchema>;
export type DayPlan = z.infer<typeof DayPlanSchema>;
export type SimEvent = z.infer<typeof EventSchema>;
export type DecisionOption = z.infer<typeof DecisionOptionSchema>;
export type DecisionConsequence = z.infer<typeof DecisionConsequenceSchema>;
export type Decision = z.infer<typeof DecisionSchema>;
export type Nudge = z.infer<typeof NudgeSchema>;
export type Memory = z.infer<typeof MemorySchema>;
export type StatusEffect = z.infer<typeof StatusEffectSchema>;
export type StatusEffectKind = z.infer<typeof StatusEffectKindSchema>;
export type EffectRequest = z.infer<typeof EffectRequestSchema>;
export type DefaultOutcome = z.infer<typeof DefaultOutcomeSchema>;
export type Presenter = z.infer<typeof PresenterSchema>;
export type Ripple = z.infer<typeof RippleSchema>;
export type Aim = z.infer<typeof AimSchema>;
export type Aims = z.infer<typeof AimsSchema>;
export type Keepsake = z.infer<typeof KeepsakeSchema>;
export type Mind = z.infer<typeof MindSchema>;
export type NotificationEvent = z.infer<typeof NotificationEventSchema>;
