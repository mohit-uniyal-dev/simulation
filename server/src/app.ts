import Fastify, { type FastifyInstance } from "fastify";
import { z } from "zod";
import {
  CharacterDraftResponseSchema,
  CharacterResponseSchema,
  CreateCharacterRequestSchema,
  IdSchema,
  NowResponseSchema,
  SessionResponseSchema,
  ageYearsAt,
  minuteOfDay,
  simDayOf,
  simMinutesAt,
  type Character,
  type CurrentActivity,
  type ErrorCode,
  type PlanBlock,
} from "@sim/shared";
import type { Db } from "./db";
import { GenerationFailedError, type LlmGateway } from "./llm/gateway";
import * as repo from "./repo";

export class HttpError extends Error {
  constructor(
    public status: number,
    public code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export interface AppDeps {
  db: Db;
  gateway: LlmGateway;
  /** Injectable clock so tests can move real time. */
  now?: () => Date;
  logger?: boolean;
}

/** Stub for Milestone 1: the activity comes straight from the routine template. */
function activityFromRoutine(blocks: PlanBlock[], simMinutes: number): CurrentActivity | null {
  const minute = minuteOfDay(simMinutes);
  const dayStart = simMinutes - minute;
  const block = blocks.find((b) => minute >= b.startMin && minute < b.endMin);
  if (!block) return null;
  return {
    type: block.activityType,
    location: block.location,
    sceneKey: block.sceneKey,
    withNpcIds: block.withNpcIds,
    startedAt: dayStart + block.startMin,
    endsAt: dayStart + block.endMin,
  };
}

export async function buildApp(deps: AppDeps): Promise<FastifyInstance> {
  const { db, gateway } = deps;
  const now = deps.now ?? (() => new Date());
  const app = Fastify({ logger: deps.logger ?? false });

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

  async function ownedCharacter(id: string, userId: string): Promise<Character> {
    if (!IdSchema.safeParse(id).success) throw new HttpError(404, "not_found", "Character not found");
    const character = await repo.getCharacter(db, id);
    if (!character) throw new HttpError(404, "not_found", "Character not found");
    if (character.userId !== userId) throw new HttpError(403, "forbidden", "Not your character");
    return character;
  }

  app.get("/health", async () => ({ ok: true, db: db.kind, llm: gateway.provider.name }));

  app.post("/auth/session", async () =>
    SessionResponseSchema.parse({ token: "dev", user: await currentUser() }),
  );

  app.post("/characters", async (req, reply) => {
    const body = CreateCharacterRequestSchema.parse(req.body);
    const user = await currentUser();
    if (user.activeCharacterId) {
      throw new HttpError(409, "active_character_exists", "You already have an active character");
    }

    let story;
    try {
      story = await gateway.call("GenerateLifeStory", {
        name: body.name,
        gender: body.gender,
        startAgeYears: body.startAgeYears,
        traits: body.traits,
      });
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

  app.post<{ Params: { id: string } }>("/characters/:id/confirm", async (req) => {
    const user = await currentUser();
    const character = await ownedCharacter(req.params.id, user.id);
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

  app.get<{ Params: { id: string } }>("/characters/:id/now", async (req) => {
    const user = await currentUser();
    const character = await ownedCharacter(req.params.id, user.id);
    const [story, state] = await Promise.all([
      repo.getLifeStory(db, character.id),
      repo.getSimState(db, character.id),
    ]);
    if (!story || !state) throw new HttpError(404, "not_found", "Character data is incomplete");

    let simMinutes = simMinutesAt(
      {
        simStartedAt: character.simStartedAt ? new Date(character.simStartedAt) : null,
        totalPausedMs: character.totalPausedMs,
        pausedAt: character.pausedAt ? new Date(character.pausedAt) : null,
      },
      now(),
    );
    if (character.diedAtSimMinutes != null) simMinutes = Math.min(simMinutes, character.diedAtSimMinutes);
    const simDay = simDayOf(simMinutes);
    const living = character.status === "active" || character.status === "paused";

    return NowResponseSchema.parse({
      simMinutes,
      simDay,
      ageYears: ageYearsAt(character.startAgeYears, simDay),
      status: character.status,
      currentActivity: living ? activityFromRoutine(story.routineTemplate, simMinutes) : null,
      needs: state.needs,
      money: state.money,
      pendingDecisions: [],
      recapAvailable: false,
    });
  });

  return app;
}
