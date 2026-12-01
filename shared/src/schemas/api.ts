import { z } from "zod";
import { DEFAULT_START_AGE_YEARS, ERROR_CODES } from "../constants";
import {
  AvatarSchema,
  CauseOfDeathSchema,
  CharacterSchema,
  CharacterStatusSchema,
  CurrentActivitySchema,
  DecisionConsequenceSchema,
  DecisionSchema,
  EndingSummarySchema,
  EventSchema,
  LifeStorySchema,
  NeedsSchema,
  NotificationPrefsSchema,
  NudgeSchema,
  SimStateSchema,
  TraitsSchema,
  UserSchema,
} from "./entities";

export const ApiErrorSchema = z.object({
  error: z.object({ code: z.enum(ERROR_CODES), message: z.string() }),
});

// POST /auth/session
export const SessionResponseSchema = z.object({ token: z.string(), user: UserSchema });

// POST /characters
export const CreateCharacterRequestSchema = z.object({
  name: z.string().min(1).max(60),
  gender: z.string().min(1).max(30),
  startAgeYears: z.number().int().min(18).max(70).default(DEFAULT_START_AGE_YEARS),
  traits: TraitsSchema,
  avatar: AvatarSchema,
});
export const CharacterDraftResponseSchema = z.object({
  character: CharacterSchema,
  lifeStory: LifeStorySchema,
});

// POST /characters/:id/reroll
export const RerollResponseSchema = z.object({
  lifeStory: LifeStorySchema,
  rerollsLeft: z.number().int().min(0),
});

// POST /characters/:id/confirm, /pause, /resume
export const CharacterResponseSchema = z.object({ character: CharacterSchema });

// GET /characters/:id/now
export const NowResponseSchema = z.object({
  simMinutes: z.number().int().min(0),
  simDay: z.number().int().min(0),
  ageYears: z.number().int(),
  status: CharacterStatusSchema,
  currentActivity: CurrentActivitySchema.nullable(),
  needs: NeedsSchema,
  money: z.number().int(),
  pendingDecisions: z.array(DecisionSchema),
  recapAvailable: z.boolean(),
});

// GET /characters/:id/timeline
export const TimelineQuerySchema = z.object({
  beforeSimMinutes: z.coerce.number().int().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});
export const TimelineResponseSchema = z.object({
  events: z.array(EventSchema),
  nextCursor: z.number().int().nullable(),
});

// GET /characters/:id/recap
export const RecapResponseSchema = z.object({
  headline: z.string(),
  highlights: z.array(z.object({ simDay: z.number().int(), title: z.string(), text: z.string() })),
  fromSimDay: z.number().int(),
  toSimDay: z.number().int(),
});

// GET /characters/:id/decisions, POST /decisions/:id/choose
export const DecisionsResponseSchema = z.object({ decisions: z.array(DecisionSchema) });
export const ChooseDecisionRequestSchema = z.object({ optionId: z.string().min(1) });
export const ChooseDecisionResponseSchema = z.object({
  decision: DecisionSchema,
  consequence: DecisionConsequenceSchema,
  state: SimStateSchema,
});

// POST /characters/:id/nudges
export const CreateNudgeRequestSchema = z.object({ nudgeKey: z.string().min(1) });
export const CreateNudgeResponseSchema = z.object({ nudge: NudgeSchema, event: EventSchema });

// GET /characters/:id/obituary
export const ObituaryResponseSchema = z.object({
  causeOfDeath: CauseOfDeathSchema,
  endingSummary: EndingSummarySchema,
  ageAtDeath: z.number().int(),
});

// PUT /me/notifications
export const UpdateNotificationsRequestSchema = z.object({
  notificationPrefs: NotificationPrefsSchema.optional(),
  pushToken: z.string().optional(),
});
export const NotificationsResponseSchema = z.object({ notificationPrefs: NotificationPrefsSchema });

// POST /dev/characters/:id/time-travel (development only)
export const TimeTravelRequestSchema = z.object({ realMinutes: z.number().positive().max(60 * 24 * 365) });

// POST /dev/demo-preset (only when the server runs with DEMO_MODE=true)
export const DEMO_PRESETS = ["fresh", "midlife", "late", "twilight"] as const;
export const DemoPresetRequestSchema = z.object({
  preset: z.enum(DEMO_PRESETS),
  name: z.string().min(1).max(60).optional(),
});

// GET /health
export const HealthResponseSchema = z.object({
  ok: z.boolean(),
  db: z.string(),
  llm: z.string(),
  demoMode: z.boolean(),
  /** True when the time-skip endpoint is available. */
  timeTravel: z.boolean(),
});

export type DemoPreset = (typeof DEMO_PRESETS)[number];
export type HealthResponse = z.infer<typeof HealthResponseSchema>;
export type ApiError = z.infer<typeof ApiErrorSchema>;
export type ErrorCode = (typeof ERROR_CODES)[number];
export type CreateCharacterRequest = z.infer<typeof CreateCharacterRequestSchema>;
export type CharacterDraftResponse = z.infer<typeof CharacterDraftResponseSchema>;
export type CharacterResponse = z.infer<typeof CharacterResponseSchema>;
export type NowResponse = z.infer<typeof NowResponseSchema>;
export type TimelineResponse = z.infer<typeof TimelineResponseSchema>;
export type RecapResponse = z.infer<typeof RecapResponseSchema>;
export type ObituaryResponse = z.infer<typeof ObituaryResponseSchema>;
export type ChooseDecisionResponse = z.infer<typeof ChooseDecisionResponseSchema>;
