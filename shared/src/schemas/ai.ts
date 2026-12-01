import { z } from "zod";
import { SIM_MINUTES_PER_DAY } from "../constants";
import {
  CauseOfDeathSchema,
  DayBlocksSchema,
  DecisionConsequenceSchema,
  DecisionOptionSchema,
  DefaultOutcomeSchema,
  PresenterSchema,
  EndingSummarySchema,
  LifeFactsSchema,
  NeedsSchema,
  NpcRoleSchema,
  StatDeltasSchema,
  TraitsSchema,
} from "./entities";

/** Included verbatim in every system prompt (spec 02, section 4). */
export const SAFETY_BLOCK =
  "Never generate, depict, suggest, or imply self-harm or suicide, as an event, a cause of death, " +
  "a decision option, or a thought. Deaths may only result from old age, illness, accident, neglect " +
  "of health, or dramatic external storyline events. Keep all content suitable for a general " +
  "audience: no sexual content, no graphic violence, no hate.";

/** Where the character lives. Added to every contract so the model writes a life that belongs there. */
export const LocaleContextSchema = z.object({
  code: z.string(),
  country: z.string(),
  currency: z.string(),
  promptHook: z.string(),
});
const locale = LocaleContextSchema.optional();
/** The starter profession and how to write it. */
export const ProfessionContextSchema = z.object({ key: z.string(), label: z.string(), promptHook: z.string() });
const profession = ProfessionContextSchema.optional();

const MemoryContextSchema = z.object({
  chapter: z.string(),
  weeks: z.array(z.string()),
  days: z.array(z.string()),
  /** Option labels chosen in the last week, so the same dilemma is not offered again. */
  recentChoices: z.array(z.string()).optional(),
});

const StateContextSchema = z.object({ needs: NeedsSchema, money: z.number() });

const NpcContextSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: NpcRoleSchema,
  affinity: z.number(),
  summary: z.string(),
});

// ---------- 4.1 GenerateLifeStory ----------

export const GenerateLifeStoryInputSchema = z.object({
  name: z.string(),
  gender: z.string(),
  startAgeYears: z.number().int(),
  traits: TraitsSchema,
  /** Set for a legacy descendant. */
  legacyHook: z.string().optional(),
  /** 0 for the first draft; 1, 2... for re-rolls, which must differ from earlier drafts. */
  variant: z.number().int().min(0).default(0),
  locale,
  profession,
});

export const GenerateLifeStoryOutputSchema = z.object({
  backstory: z.string().min(50),
  facts: LifeFactsSchema,
  chapter: z.string().min(1),
  npcs: z
    .array(
      z.object({
        name: z.string().min(1),
        role: NpcRoleSchema,
        affinity: z.number().int().min(-100).max(100),
        summary: z.string(),
      }),
    )
    .min(2)
    .max(8),
  initialState: z.object({ needs: NeedsSchema, money: z.number().int() }),
  routineTemplate: DayBlocksSchema,
  portraitPrompt: z.string().min(1),
});

// ---------- 4.2 GenerateDayPlan ----------

export const GenerateDayPlanInputSchema = z.object({
  locale,
  profession,
  name: z.string().default(""),
  facts: LifeFactsSchema,
  traits: TraitsSchema,
  ageYears: z.number().int(),
  simDay: z.number().int(),
  state: StateContextSchema,
  npcs: z.array(NpcContextSchema),
  memory: MemoryContextSchema,
  allowedActivityTypes: z.array(z.string()),
  allowedSceneKeys: z.array(z.string()),
});

const minuteInDay = z.number().int().min(0).max(SIM_MINUTES_PER_DAY - 1);

export const PlannedDecisionSchema = z
  .object({
    atMin: minuteInDay,
    expiresAfterMin: z.number().int().min(60).max(SIM_MINUTES_PER_DAY),
    prompt: z.string().min(1),
    options: z.array(DecisionOptionSchema).min(2).max(3),
    defaultOptionId: z.string(),
    /** Who raises it: one of the people in the character's life, a phone call, a letter, or nobody. */
    presenter: PresenterSchema.default({ kind: "self" }),
    /** What the presenter says, in their own voice, at most 90 characters. */
    line: z.string().max(120).nullish(),
    defaultOutcome: DefaultOutcomeSchema.nullish(),
  })
  .refine(
    (d) => d.options.some((o) => o.id === d.defaultOptionId),
    "defaultOptionId must match one of the options",
  );

export const GenerateDayPlanOutputSchema = z.object({
  blocks: DayBlocksSchema,
  notableEvents: z
    .array(
      z.object({
        atMin: minuteInDay,
        title: z.string().min(1),
        importance: z.number().int().min(1).max(5),
        statDeltas: StatDeltasSchema,
        /** One sentence for the diary. */
        text: z.string().max(300).nullish(),
      }),
    )
    .max(2),
  /** One major crossroads a day. */
  decisions: z.array(PlannedDecisionSchema).min(1).max(2),
});

// ---------- 4.3 NarrateMoment ----------

export const NarrateMomentInputSchema = z.object({
  locale,
  name: z.string().default(""),
  facts: LifeFactsSchema,
  events: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        activityType: z.string().nullable(),
        location: z.string(),
        withNpcs: z.array(z.string()),
      }),
    )
    .min(1)
    .max(10),
});

export const NarrateMomentOutputSchema = z.object({
  narratives: z.array(z.object({ id: z.string(), text: z.string().min(1).max(400) })),
});

// ---------- 4.4 ResolveDecision ----------

export const ResolveDecisionInputSchema = z.object({
  locale,
  name: z.string().default(""),
  facts: LifeFactsSchema,
  traits: TraitsSchema,
  state: StateContextSchema,
  /** The people whose affinity the outcome may change, by id. */
  npcs: z.array(NpcContextSchema).default([]),
  decision: z.object({ prompt: z.string(), options: z.array(DecisionOptionSchema) }),
  chosenOptionId: z.string(),
});

export const ResolveDecisionOutputSchema = DecisionConsequenceSchema;

// ---------- 4.5 GenerateRecap ----------

export const GenerateRecapInputSchema = z.object({
  locale,
  name: z.string().default(""),
  ageYears: z.number().int().optional(),
  facts: LifeFactsSchema,
  fromSimDay: z.number().int(),
  toSimDay: z.number().int(),
  stateBefore: StateContextSchema,
  stateAfter: StateContextSchema,
  resolvedEvents: z.array(z.object({ simDay: z.number().int(), title: z.string() })),
});

export const GenerateRecapOutputSchema = z.object({
  headline: z.string().min(1),
  highlights: z
    .array(z.object({ simDay: z.number().int(), title: z.string(), text: z.string() }))
    .min(3)
    .max(5),
  weekMemories: z.array(z.string()),
});

// ---------- 4.6 GenerateObituary ----------

export const GenerateObituaryInputSchema = z.object({
  locale,
  name: z.string(),
  facts: LifeFactsSchema,
  ageAtDeath: z.number().int(),
  causeOfDeath: CauseOfDeathSchema,
  chapterMemories: z.array(z.string()),
  topEvents: z.array(z.object({ ageYears: z.number().int(), title: z.string() })),
  npcs: z.array(NpcContextSchema),
  decisionsMade: z.number().int(),
});

export const GenerateObituaryOutputSchema = EndingSummarySchema;

// ---------- 4.7 SummarizeMemory ----------

export const SummarizeMemoryInputSchema = z.object({
  level: z.enum(["day", "week", "chapter"]),
  facts: LifeFactsSchema,
  items: z.array(z.string()).min(1),
});

export const SummarizeMemoryOutputSchema = z.object({ summary: z.string().min(1).max(1200) });

// ---------- Contract registry ----------

export const AI_CONTRACTS = {
  GenerateLifeStory: { input: GenerateLifeStoryInputSchema, output: GenerateLifeStoryOutputSchema },
  GenerateDayPlan: { input: GenerateDayPlanInputSchema, output: GenerateDayPlanOutputSchema },
  NarrateMoment: { input: NarrateMomentInputSchema, output: NarrateMomentOutputSchema },
  ResolveDecision: { input: ResolveDecisionInputSchema, output: ResolveDecisionOutputSchema },
  GenerateRecap: { input: GenerateRecapInputSchema, output: GenerateRecapOutputSchema },
  GenerateObituary: { input: GenerateObituaryInputSchema, output: GenerateObituaryOutputSchema },
  SummarizeMemory: { input: SummarizeMemoryInputSchema, output: SummarizeMemoryOutputSchema },
} as const;

export type AiContractName = keyof typeof AI_CONTRACTS;
export type AiInput<N extends AiContractName> = z.input<(typeof AI_CONTRACTS)[N]["input"]>;
export type AiOutput<N extends AiContractName> = z.output<(typeof AI_CONTRACTS)[N]["output"]>;

export type GenerateLifeStoryOutput = z.infer<typeof GenerateLifeStoryOutputSchema>;
export type GenerateDayPlanOutput = z.infer<typeof GenerateDayPlanOutputSchema>;
