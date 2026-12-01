import { AsyncLocalStorage } from "node:async_hooks";
import cors from "@fastify/cors";
import Fastify, { type FastifyInstance } from "fastify";
import { z } from "zod";
import {
  CharacterDraftResponseSchema,
  CharacterResponseSchema,
  ChooseDecisionRequestSchema,
  ChooseDecisionResponseSchema,
  CreateCharacterRequestSchema,
  DemoPresetRequestSchema,
  HealthResponseSchema,
  DecisionsResponseSchema,
  IdSchema,
  MAX_REROLLS,
  NowResponseSchema,
  ObituaryResponseSchema,
  PushTokenRequestSchema,
  ReadNotificationsRequestSchema,
  ReadNotificationsResponseSchema,
  genderForName,
  localeContext,
  presentationForName,
  professionContext,
  professionInfo,
  type Profession,
  packFor,
  RecapResponseSchema,
  RerollResponseSchema,
  SessionResponseSchema,
  AnswerTraitRequestSchema,
  CreateNudgeRequestSchema,
  CreateNudgeResponseSchema,
  SetMoneyRequestSchema,
  TimeTravelRequestSchema,
  TimelineQuerySchema,
  TimelineResponseSchema,
  type Avatar,
  type Character,
  type DemoPreset,
  type Traits,
  type User,
} from "@sim/shared";
import type { Db } from "./db";
import { HttpError } from "./errors";
import { GenerationFailedError, type LlmGateway } from "./llm/gateway";
import * as repo from "./repo";
import * as sim from "./repo-sim";
import { SimService } from "./sim/service";

export { HttpError };

export interface AppDeps {
  db: Db;
  gateway: LlmGateway;
  /** Injectable clock so tests can move real time. */
  now?: () => Date;
  logger?: boolean;
  /** Enables the time-skip route. On by default outside production, and whenever demo mode is on. */
  devRoutes?: boolean;
  /** Enables POST /dev/demo-preset so testers can start or restart a ready-made life. */
  demoMode?: boolean;
  /** Allowed browser origins. Unset allows any origin. */
  corsOrigins?: string[];
}

/** Ready-made characters for the demo. Each starts at a different stage of the same life, in the chosen country. */
function demoPreset(preset: DemoPreset, locale: string, profession: Profession, gender: "female" | "male"): { name: string; gender: string; startAgeYears: number; traits: Traits; avatar: Avatar } {
  const pack = packFor(locale);
  const traits: Traits = {
    temperament: 3,
    ambition: 4,
    sociability: 3,
    riskTolerance: 4,
    healthHabits: 3,
    values: pack.onboarding.values.slice(3, 5),
    interests: [pack.onboarding.interests[6]!, pack.onboarding.interests[8]!],
    background: pack.onboarding.backgrounds[0]!,
  };
  // Every ready-made life is a different person: the name, and with it the gender and look,
  // changes with both the stage of life and the profession.
  const names = {
    IN: { female: ["Ananya", "Meera", "Kavya", "Isha", "Diya", "Asha"], male: ["Rohan", "Kabir", "Aarav", "Arjun", "Dev", "Nikhil"] },
    GLOBAL: { female: ["Maya", "Noor", "Ana", "Nina", "Sara", "Lila"], male: ["Leo", "Omar", "Tom", "Marco", "Ben", "Noah"] },
  }[pack.code === "IN" ? "IN" : "GLOBAL"][gender];
  const turn = { designer: 0, construction: 1, teacher: 2, scientist: 3, student: 4, doctor: 5 }[profession];
  const name = names[(["fresh", "midlife", "late", "twilight"].indexOf(preset) + turn) % names.length]!;
  const look = presentationForName(name);
  const older = preset === "late" || preset === "twilight";
  const avatar = (hairColor: string, outfit: string, accessory: string | null): Avatar => ({
    body: look === "male" ? "broad" : "average",
    skin: "tan",
    hair: look === "male" ? "short" : look === "female" ? (older ? "bun" : "long") : "wavy",
    hairColor,
    outfit: look === "female" && pack.code === "IN" && outfit !== "smart" ? "kurta" : outfit,
    accessory,
    facialHair: look === "male" ? (older ? "moustache" : preset === "midlife" ? "stubble" : null) : null,
  });
  const young = pack.code === "IN" ? "black" : "auburn";
  const stage = {
    fresh: { startAgeYears: professionInfo(profession).startAgeYears, avatar: avatar(young, "casual", null) },
    midlife: { startAgeYears: 40, avatar: avatar(young, "smart", "glasses") },
    late: { startAgeYears: 60, avatar: avatar("grey", "cozy", "glasses") },
    twilight: { startAgeYears: 70, avatar: avatar("grey", "cozy", "scarf") },
  }[preset];
  return { name, gender: genderForName(name), traits, ...stage };
}

const DEVICE_ID = /^[A-Za-z0-9_-]{8,64}$/;

type IdParams = { Params: { id: string } };

export async function buildApp(deps: AppDeps): Promise<FastifyInstance> {
  const { db, gateway } = deps;
  const now = deps.now ?? (() => new Date());
  const service = new SimService(db, gateway, now);
  const app = Fastify({ logger: deps.logger ?? false });
  // The web client runs on another origin. Set CORS_ORIGIN to restrict which ones may call the API.
  await app.register(cors, { origin: deps.corsOrigins?.length ? deps.corsOrigins : true });

  // Each request carries the device id of the browser or phone it came from.
  const requestContext = new AsyncLocalStorage<{ deviceId?: string; user?: Promise<User> }>();
  app.addHook("onRequest", (req, _reply, done) => {
    const header = req.headers["x-device-id"];
    const deviceId = typeof header === "string" && DEVICE_ID.test(header) ? header : undefined;
    requestContext.run({ deviceId }, done);
  });

  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof HttpError) {
      return reply.status(err.status).send({ error: { code: err.code, message: err.message } });
    }
    if (err instanceof z.ZodError) {
      return reply
        .status(400)
        .send({ error: { code: "bad_request", message: z.prettifyError(err) } });
    }
    const status = (err as { statusCode?: number }).statusCode;
    if (status && status >= 400 && status < 500) {
      return reply
        .status(status)
        .send({ error: { code: "bad_request", message: (err as Error).message } });
    }
    app.log.error(err);
    return reply.status(500).send({ error: { code: "bad_request", message: "Internal error" } });
  });

  app.setNotFoundHandler((_req, reply) =>
    reply.status(404).send({ error: { code: "not_found", message: "Route not found" } }),
  );

  // Identity stub: one user per device id. Real auth replaces this later.
  // The user row is read at most once per request; pass `fresh` to read it again.
  const currentUser = (fresh = false): Promise<User> => {
    const store = requestContext.getStore();
    if (!store) return repo.ensureUser(db, undefined, now());
    if (fresh || !store.user) store.user = repo.ensureUser(db, store.deviceId, now());
    return store.user;
  };
  // A device's user id never changes, so it is remembered and most requests need no user query at all.
  const userIds = new Map<string, string>();
  const currentUserId = async (): Promise<string> => {
    const key = requestContext.getStore()?.deviceId ?? "";
    const known = userIds.get(key);
    if (known) return known;
    const { id } = await currentUser();
    userIds.set(key, id);
    return id;
  };
  const timeTravel = Boolean(deps.devRoutes || deps.demoMode);

  /** A well-formed character id from the URL, or 404 before any query is made. */
  const characterId = (id: string): string => {
    if (!IdSchema.safeParse(id).success) throw new HttpError(404, "not_found", "Character not found");
    return id;
  };

  async function ownedCharacter(id: string): Promise<Character> {
    const [userId, character] = await Promise.all([currentUserId(), repo.getCharacter(db, characterId(id))]);
    if (!character) throw new HttpError(404, "not_found", "Character not found");
    if (character.userId !== userId) throw new HttpError(403, "forbidden", "Not your character");
    return character;
  }

  app.get("/health", async () =>
    HealthResponseSchema.parse({
      ok: true,
      db: db.kind,
      llm: gateway.provider.name,
      demoMode: Boolean(deps.demoMode),
      timeTravel,
    }),
  );
  app.get("/", async () => ({ ok: true, service: "life-sim API" }));

  app.post("/auth/session", async () =>
    SessionResponseSchema.parse({ token: "dev", user: await currentUser() }),
  );

  // ---------- Character setup ----------

  app.post("/characters", async (req, reply) => {
    const body = CreateCharacterRequestSchema.parse(req.body);
    const user = await currentUser();
    if (user.activeCharacterId) {
      // The active character may have died since the last read.
      await service.sync(user.activeCharacterId);
      if ((await currentUser(true)).activeCharacterId) {
        throw new HttpError(409, "active_character_exists", "You already have an active character");
      }
    }

    const startAgeYears = body.startAgeYears ?? professionInfo(body.profession).startAgeYears;
    let story;
    try {
      story = await gateway.call(
        "GenerateLifeStory",
        {
          name: body.name,
          gender: body.gender,
          startAgeYears,
          traits: body.traits,
          locale: localeContext(body.locale),
          profession: professionContext(body.profession),
        },
        { userId: user.id },
      );
    } catch (err) {
      if (err instanceof GenerationFailedError) {
        req.log.error(err);
        throw new HttpError(502, "generation_failed", "Could not generate a life story. Try again.");
      }
      throw err;
    }

    const created = await repo.insertDraft(db, { userId: user.id, ...body, startAgeYears }, story, now());
    return reply.status(201).send(CharacterDraftResponseSchema.parse(created));
  });

  app.get<IdParams>("/characters/:id", async (req) => {
    const bundle = await service.getBundle(characterId(req.params.id), await currentUserId());
    return CharacterDraftResponseSchema.parse({ character: bundle.character, lifeStory: bundle.story });
  });

  app.post<IdParams>("/characters/:id/reroll", async (req) => {
    const character = await ownedCharacter(req.params.id);
    if (character.status !== "draft") {
      throw new HttpError(400, "bad_request", "Only a draft character can be re-rolled");
    }
    if (character.rerollsUsed >= MAX_REROLLS) {
      throw new HttpError(409, "reroll_limit", "No re-rolls left for this character");
    }
    let story;
    try {
      story = await gateway.call(
        "GenerateLifeStory",
        {
          name: character.name,
          gender: character.gender,
          startAgeYears: character.startAgeYears,
          traits: character.traits,
          variant: character.rerollsUsed + 1,
          locale: localeContext(character.locale),
          profession: professionContext(character.profession),
        },
        { userId: character.userId, characterId: character.id },
      );
    } catch (err) {
      if (err instanceof GenerationFailedError) {
        req.log.error(err);
        throw new HttpError(502, "generation_failed", "Could not generate a life story. Try again.");
      }
      throw err;
    }
    const updated = await db.tx((q) => repo.replaceDraftStory(q, character.id, story));
    return RerollResponseSchema.parse({
      lifeStory: updated.lifeStory,
      rerollsLeft: MAX_REROLLS - updated.character.rerollsUsed,
    });
  });

  app.post<IdParams>("/characters/:id/confirm", async (req) => {
    const [character, user] = await Promise.all([ownedCharacter(req.params.id), currentUser()]);
    if (character.status !== "draft") {
      throw new HttpError(400, "bad_request", "Only a draft character can be confirmed");
    }
    if (user.activeCharacterId) {
      throw new HttpError(409, "active_character_exists", "You already have an active character");
    }
    const active = await repo.activateCharacter(db, character.id, user.id, now());
    return CharacterResponseSchema.parse({ character: active });
  });

  // ---------- Reads: each one first advances the simulation to now ----------

  app.get<IdParams>("/characters/:id/now", async (req) => {
    return NowResponseSchema.parse(await service.getNow(characterId(req.params.id), await currentUserId()));
  });

  app.get<IdParams>("/characters/:id/timeline", async (req) => {
    const query = TimelineQuerySchema.parse(req.query);
    return TimelineResponseSchema.parse(
      await service.getTimeline(characterId(req.params.id), query.beforeSimMinutes, query.limit, await currentUserId()),
    );
  });

  app.get<IdParams>("/characters/:id/recap", async (req, reply) => {
    const recap = await service.getRecap(characterId(req.params.id), await currentUserId());
    if (!recap) return reply.status(204).send();
    return RecapResponseSchema.parse(recap);
  });

  app.get<IdParams>("/characters/:id/decisions", async (req) => {
    return DecisionsResponseSchema.parse({
      decisions: await service.getDecisions(characterId(req.params.id), await currentUserId()),
    });
  });

  app.get<IdParams>("/characters/:id/obituary", async (req) => {
    return ObituaryResponseSchema.parse(await service.getObituary(characterId(req.params.id), await currentUserId()));
  });

  // ---------- Writes ----------

  app.post<IdParams>("/decisions/:id/choose", async (req) => {
    const body = ChooseDecisionRequestSchema.parse(req.body);
    if (!IdSchema.safeParse(req.params.id).success) {
      throw new HttpError(404, "not_found", "Decision not found");
    }
    return ChooseDecisionResponseSchema.parse(await service.choose(req.params.id, body.optionId, await currentUserId()));
  });

  // ---------- Notifications ----------

  app.post("/notifications/read", async (req) => {
    const body = ReadNotificationsRequestSchema.parse(req.body);
    const ids = body.ids.filter((id) => IdSchema.safeParse(id).success);
    const read = ids.length ? await sim.markNotificationsRead(db, await currentUserId(), ids, now()) : 0;
    return ReadNotificationsResponseSchema.parse({ read });
  });

  // Full-version hook: the token is stored so a push sender can reach this device. The demo sends nothing.
  app.post("/devices/push-token", async (req) => {
    const body = PushTokenRequestSchema.parse(req.body);
    await sim.registerDevice(db, await currentUserId(), body.token, body.platform, now());
    return { ok: true };
  });

  // One small thing done right now for a need that is running low.
  app.post<IdParams>("/characters/:id/nudges", async (req, reply) => {
    const body = CreateNudgeRequestSchema.parse(req.body);
    const done = await service.nudge(characterId(req.params.id), body.need, await currentUserId());
    return reply.status(201).send(CreateNudgeResponseSchema.parse(done));
  });

  // Accepts or declines a trait the character has earned.
  app.post<IdParams>("/characters/:id/traits", async (req) => {
    const body = AnswerTraitRequestSchema.parse(req.body);
    return service.answerTrait(characterId(req.params.id), body.key, body.accept, await currentUserId());
  });

  // Ends the current life early. The story is kept; the player goes back to start a new one.
  app.post<IdParams>("/characters/:id/abandon", async (req) => {
    const character = await ownedCharacter(req.params.id);
    const ended = await repo.abandonCharacter(db, character.id, character.userId, now());
    if (!ended) throw new HttpError(404, "not_found", "Character not found");
    return CharacterResponseSchema.parse({ character: ended });
  });

  // Real lives run continuously. Pausing is a tester control, available with the dev routes or in demo mode.
  const testerOnly = () => {
    if (!timeTravel) throw new HttpError(403, "forbidden", "A life cannot be paused");
  };

  app.post<IdParams>("/characters/:id/pause", async (req) => {
    testerOnly();
    const character = await ownedCharacter(req.params.id);
    return CharacterResponseSchema.parse({ character: await service.pause(character.id) });
  });

  app.post<IdParams>("/characters/:id/resume", async (req) => {
    testerOnly();
    const character = await ownedCharacter(req.params.id);
    return CharacterResponseSchema.parse({ character: await service.resume(character.id) });
  });

  if (deps.demoMode) {
    // Replaces this device's current life with a ready-made one at the chosen stage.
    app.post("/dev/demo-preset", async (req, reply) => {
      const body = DemoPresetRequestSchema.parse(req.body);
      const preset = demoPreset(body.preset, body.locale, body.profession, body.gender);
      const user = await currentUser();
      const name = body.name ?? preset.name;
      const gender = preset.gender;

      let story;
      try {
        story = await gateway.call(
          "GenerateLifeStory",
          { name, gender, startAgeYears: preset.startAgeYears, traits: preset.traits, locale: localeContext(body.locale), profession: professionContext(body.profession) },
          { userId: user.id },
        );
      } catch (err) {
        if (err instanceof GenerationFailedError) {
          req.log.error(err);
          throw new HttpError(502, "generation_failed", "Could not generate a life story. Try again.");
        }
        throw err;
      }

      const input = { userId: user.id, name, gender, startAgeYears: preset.startAgeYears, locale: body.locale, profession: body.profession, traits: preset.traits, avatar: preset.avatar };
      const previous = user.activeCharacterId;
      // One statement when there is nothing to replace; otherwise delete and insert together.
      const created = previous
        ? await db.tx(async (q) => {
            await repo.deleteCharacter(q, previous);
            return repo.insertDraft(q, input, story, now(), { activate: true });
          })
        : await repo.insertDraft(db, input, story, now(), { activate: true });
      return reply.status(201).send(CharacterDraftResponseSchema.parse(created));
    });
  }

  if (timeTravel) {
    // Sets the balance, so testers can see what running short looks like without waiting for it.
    app.post<IdParams>("/dev/characters/:id/money", async (req) => {
      const body = SetMoneyRequestSchema.parse(req.body);
      const character = await ownedCharacter(req.params.id);
      await service.sync(character.id);
      await repo.setMoney(db, character.id, body.money);
      return { ok: true };
    });

    app.post<IdParams>("/dev/characters/:id/time-travel", async (req) => {
      const body = TimeTravelRequestSchema.parse(req.body);
      return CharacterResponseSchema.parse({
        character: await service.timeTravel(characterId(req.params.id), await currentUserId(), body.realMinutes),
      });
    });
  }

  return app;
}
