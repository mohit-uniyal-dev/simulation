import { z } from "zod";
import { ERROR_CODES } from "../constants";
import { BOND_TIER_IDS } from "../bonds";
import { TRAIT_KEYS } from "../mind";
import { DEFAULT_PROFESSION } from "../professions";
import {
  AvatarSchema,
  NotificationEventSchema,
  NpcRoleSchema,
  ProfessionSchema,
  RippleSchema,
  StatusEffectSchema,
  CauseOfDeathSchema,
  CharacterSchema,
  CharacterStatusSchema,
  CurrentActivitySchema,
  DecisionConsequenceSchema,
  DecisionSchema,
  EndingSummarySchema,
  EventSchema,
  KeepsakeSchema,
  LifeStorySchema,
  NeedsSchema,
  NotificationPrefsSchema,
  NudgeSchema,
  SimStateSchema,
  StatDeltasSchema,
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
  /** Defaults to the starting age of the chosen profession. */
  startAgeYears: z.number().int().min(18).max(70).optional(),
  locale: z.string().min(2).max(12).default("IN"),
  profession: ProfessionSchema.default(DEFAULT_PROFESSION),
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
  /** True when the balance is under the locale's low-cash line. */
  lowCash: z.boolean(),
  /** Game days until the next payday (1-30). */
  daysToPayday: z.number().int(),
  pendingDecisions: z.array(DecisionSchema),
  recapAvailable: z.boolean(),
  locale: z.string(),
  profession: ProfessionSchema,
  /** Active status effects, including a derived "exhausted" when energy is very low. */
  effects: z.array(StatusEffectSchema),
  /** The people in this life, for visitors on the stage. */
  people: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      role: NpcRoleSchema,
      affinity: z.number(),
      /** The bond, as a tier. */
      tier: z.enum(BOND_TIER_IDS),
      tierLabel: z.string(),
      /** "Colleague · Kaveri Design Studio" */
      roleLabel: z.string(),
      /** One line on how things stand. */
      status: z.string(),
    }),
  ),
  /** Everything that has appeared in their room, oldest first. The newest six are on show. */
  keepsakes: z.array(KeepsakeSchema),
  /** Traits held and traits on offer, with what each one does. */
  mind: z.object({
    slots: z.number().int(),
    traits: z.array(z.object({ key: z.enum(TRAIT_KEYS), name: z.string(), day: z.number().int(), earnedBy: z.string(), effect: z.string() })),
    offers: z.array(z.object({ key: z.enum(TRAIT_KEYS), name: z.string(), earnedBy: z.string(), effect: z.string() })),
  }),
  /** The one thing they want and the one thing they fear, right now. */
  want: z.object({ text: z.string() }).nullable(),
  fear: z.object({ text: z.string() }).nullable(),
  /** The newest diary line, for the diary handle. */
  latestEntry: z.object({ title: z.string(), simMinutes: z.number().int() }).nullable(),
  /** Unread notification events, newest first. */
  notifications: z.array(NotificationEventSchema),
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
  ripple: RippleSchema,
});

// POST /notifications/read
export const ReadNotificationsRequestSchema = z.object({ ids: z.array(z.string()).min(1).max(100) });
export const ReadNotificationsResponseSchema = z.object({ read: z.number().int() });

// POST /devices/push-token
export const PushTokenRequestSchema = z.object({
  token: z.string().min(8).max(512),
  platform: z.enum(["ios", "android", "web"]),
});

// POST /characters/:id/nudges
export const CreateNudgeRequestSchema = z.object({ need: z.enum(["energy", "hunger", "mood", "health", "social"]) });
export const CreateNudgeResponseSchema = z.object({
  nudge: NudgeSchema,
  event: EventSchema,
  needs: NeedsSchema,
  money: z.number().int(),
  /** What changed, for the badges on the rings. */
  statDeltas: StatDeltasSchema,
  /** The game minute from which this need can be nudged again. */
  readyAtSimMinutes: z.number().int(),
});
export type CreateNudgeResponse = z.infer<typeof CreateNudgeResponseSchema>;

// GET /characters/:id/obituary
export const ObituaryResponseSchema = z.object({
  causeOfDeath: CauseOfDeathSchema,
  endingSummary: EndingSummarySchema,
  ageAtDeath: z.number().int(),
  /** What was in their room at the end, and who they had become. */
  keepsakes: z.array(KeepsakeSchema).default([]),
  traits: z.array(z.string()).default([]),
});

// PUT /me/notifications
export const UpdateNotificationsRequestSchema = z.object({
  notificationPrefs: NotificationPrefsSchema.optional(),
  pushToken: z.string().optional(),
});
export const NotificationsResponseSchema = z.object({ notificationPrefs: NotificationPrefsSchema });

// POST /dev/characters/:id/time-travel (development only)
export const TimeTravelRequestSchema = z.object({ realMinutes: z.number().positive().max(60 * 24 * 365) });

// POST /dev/characters/:id/money (tester control, same gate as time travel)
export const SetMoneyRequestSchema = z.object({ money: z.number().int().min(-10_000_000).max(100_000_000) });

// POST /characters/:id/traits
export const AnswerTraitRequestSchema = z.object({ key: z.enum(TRAIT_KEYS), accept: z.boolean() });

// POST /dev/demo-preset (only when the server runs with DEMO_MODE=true)
export const DEMO_PRESETS = ["fresh", "midlife", "late", "twilight"] as const;
export const DemoPresetRequestSchema = z.object({
  preset: z.enum(DEMO_PRESETS),
  name: z.string().min(1).max(60).optional(),
  locale: z.string().min(2).max(12).default("IN"),
  /** Which of the two ready-made people to play; sets the name and the look. */
  gender: z.enum(["female", "male"]).default("female"),
  /** The "fresh" preset starts at the age and balance of this profession. */
  profession: ProfessionSchema.default(DEFAULT_PROFESSION),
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
