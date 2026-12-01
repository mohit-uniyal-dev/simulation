import cors from "@fastify/cors";
import Fastify, { type FastifyInstance } from "fastify";
import { z } from "zod";
import {
  CharacterDraftResponseSchema,
  CharacterResponseSchema,
  ChooseDecisionRequestSchema,
  ChooseDecisionResponseSchema,
  CreateCharacterRequestSchema,
  DecisionsResponseSchema,
  IdSchema,
  MAX_REROLLS,
  NowResponseSchema,
  ObituaryResponseSchema,
  RecapResponseSchema,
  RerollResponseSchema,
  SessionResponseSchema,
  TimeTravelRequestSchema,
  TimelineQuerySchema,
  TimelineResponseSchema,
  type Character,
} from "@sim/shared";
import type { Db } from "./db";
import { HttpError } from "./errors";
import { GenerationFailedError, type LlmGateway } from "./llm/gateway";
import * as repo from "./repo";
import { SimService } from "./sim/service";

export { HttpError };

export interface AppDeps {
  db: Db;
  gateway: LlmGateway;
  /** Injectable clock so tests can move real time. */
  now?: () => Date;
  logger?: boolean;
  /** Enables /dev routes such as time travel. Never enable in production. */
  devRoutes?: boolean;
}

type IdParams = { Params: { id: string } };

export async function buildApp(deps: AppDeps): Promise<FastifyInstance> {
  const { db, gateway } = deps;
  const now = deps.now ?? (() => new Date());
  const service = new SimService(db, gateway, now);
  const app = Fastify({ logger: deps.logger ?? false });
  // The Expo web build runs on another origin. Tighten this before any public deployment.
  await app.register(cors, { origin: true });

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

  // Auth stub: every request is the dev user. Real auth replaces this later.
  const currentUser = () => repo.ensureDevUser(db, now());

  async function ownedCharacter(id: string): Promise<Character> {
    const user = await currentUser();
    if (!IdSchema.safeParse(id).success) throw new HttpError(404, "not_found", "Character not found");
    const character = await repo.getCharacter(db, id);
    if (!character) throw new HttpError(404, "not_found", "Character not found");
    if (character.userId !== user.id) throw new HttpError(403, "forbidden", "Not your character");
    return character;
  }

  app.get("/health", async () => ({ ok: true, db: db.kind, llm: gateway.provider.name }));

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
      if ((await currentUser()).activeCharacterId) {
        throw new HttpError(409, "active_character_exists", "You already have an active character");
      }
    }

    let story;
    try {
      story = await gateway.call(
        "GenerateLifeStory",
        { name: body.name, gender: body.gender, startAgeYears: body.startAgeYears, traits: body.traits },
        { userId: user.id },
      );
    } catch (err) {
      if (err instanceof GenerationFailedError) {
        req.log.error(err);
        throw new HttpError(502, "generation_failed", "Could not generate a life story. Try again.");
      }
      throw err;
    }

    const created = await db.tx((q) => repo.insertDraft(q, { userId: user.id, ...body }, story, now()));
    return reply.status(201).send(CharacterDraftResponseSchema.parse(created));
  });

  app.get<IdParams>("/characters/:id", async (req) => {
    const character = await ownedCharacter(req.params.id);
    const fresh = await service.sync(character.id);
    const current = (await repo.getCharacter(db, fresh.id))!;
    const lifeStory = await repo.getLifeStory(db, character.id);
    return CharacterDraftResponseSchema.parse({ character: current, lifeStory });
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
    const character = await ownedCharacter(req.params.id);
    const user = await currentUser();
    if (character.status !== "draft") {
      throw new HttpError(400, "bad_request", "Only a draft character can be confirmed");
    }
    if (user.activeCharacterId) {
      throw new HttpError(409, "active_character_exists", "You already have an active character");
    }
    const active = await db.tx(async (q) => {
      const updated = await repo.activateCharacter(q, character.id, now());
      await repo.setActiveCharacter(q, user.id, character.id);
      return updated;
    });
    return CharacterResponseSchema.parse({ character: active });
  });

  // ---------- Reads: each one first advances the simulation to now ----------

  app.get<IdParams>("/characters/:id/now", async (req) => {
    const character = await ownedCharacter(req.params.id);
    return NowResponseSchema.parse(await service.getNow(character.id));
  });

  app.get<IdParams>("/characters/:id/timeline", async (req) => {
    const character = await ownedCharacter(req.params.id);
    const query = TimelineQuerySchema.parse(req.query);
    return TimelineResponseSchema.parse(
      await service.getTimeline(character.id, query.beforeSimMinutes, query.limit),
    );
  });

  app.get<IdParams>("/characters/:id/recap", async (req, reply) => {
    const character = await ownedCharacter(req.params.id);
    const recap = await service.getRecap(character.id);
    if (!recap) return reply.status(204).send();
    return RecapResponseSchema.parse(recap);
  });

  app.get<IdParams>("/characters/:id/decisions", async (req) => {
    const character = await ownedCharacter(req.params.id);
    return DecisionsResponseSchema.parse({ decisions: await service.getDecisions(character.id) });
  });

  app.get<IdParams>("/characters/:id/obituary", async (req) => {
    const character = await ownedCharacter(req.params.id);
    return ObituaryResponseSchema.parse(await service.getObituary(character.id));
  });

  // ---------- Writes ----------

  app.post<IdParams>("/decisions/:id/choose", async (req) => {
    const body = ChooseDecisionRequestSchema.parse(req.body);
    if (!IdSchema.safeParse(req.params.id).success) {
      throw new HttpError(404, "not_found", "Decision not found");
    }
    const user = await currentUser();
    return ChooseDecisionResponseSchema.parse(await service.choose(req.params.id, body.optionId, user.id));
  });

  app.post<IdParams>("/characters/:id/pause", async (req) => {
    const character = await ownedCharacter(req.params.id);
    return CharacterResponseSchema.parse({ character: await service.pause(character.id) });
  });

  app.post<IdParams>("/characters/:id/resume", async (req) => {
    const character = await ownedCharacter(req.params.id);
    return CharacterResponseSchema.parse({ character: await service.resume(character.id) });
  });

  if (deps.devRoutes) {
    app.post<IdParams>("/dev/characters/:id/time-travel", async (req) => {
      const character = await ownedCharacter(req.params.id);
      const body = TimeTravelRequestSchema.parse(req.body);
      return CharacterResponseSchema.parse({
        character: await service.timeTravel(character.id, body.realMinutes),
      });
    });
  }

  return app;
}
