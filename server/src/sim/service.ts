import {
  ACTIVITY_TYPES,
  SCENE_KEYS,
  SIM_MINUTES_PER_DAY,
  ageYearsAt,
  simDayOf,
  simMinutesAt,
  type AiOutput,
  type Character,
  type Decision,
  type DecisionConsequence,
  type EndingSummary,
  type LifeStory,
  type Npc,
  type NowResponse,
  type ObituaryResponse,
  type RecapResponse,
  type SimState,
  type TimelineResponse,
} from "@sim/shared";
import type { Db } from "../db";
import { DECISION_POOL, fallbackConsequence, templateNarrative } from "../engine/content";
import { activityAt, advance, blockAt, type EngineResult, type EngineState, type ScheduledEffect } from "../engine/engine";
import { pick, seededRng } from "../engine/rng";
import { HttpError } from "../errors";
import { GenerationFailedError, type LlmGateway } from "../llm/gateway";
import * as repo from "../repo";
import * as sim from "../repo-sim";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const NEED_KEYS = ["energy", "hunger", "mood", "health", "social"] as const;

/** Runs `fn`, returning null when the LLM is unavailable so the caller can use its fallback. */
async function orFallback<T>(fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof GenerationFailedError) return null;
    throw err;
  }
}

/**
 * Lazy simulation: nothing runs until someone reads a character. Every read first
 * brings the stored state up to the present, then answers from the database.
 */
export class SimService {
  private locks = new Map<string, Promise<unknown>>();

  constructor(
    private db: Db,
    private gateway: LlmGateway,
    private now: () => Date,
  ) {}

  /** One operation at a time per character, so two requests cannot advance the same span twice. */
  private withLock<T>(characterId: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.locks.get(characterId) ?? Promise.resolve();
    const next = prev.then(fn, fn);
    this.locks.set(
      characterId,
      next.catch(() => {}),
    );
    return next;
  }

  simNow(c: Character): number {
    const minutes = simMinutesAt(
      {
        simStartedAt: c.simStartedAt ? new Date(c.simStartedAt) : null,
        totalPausedMs: c.totalPausedMs,
        pausedAt: c.pausedAt ? new Date(c.pausedAt) : null,
      },
      this.now(),
    );
    return c.diedAtSimMinutes != null ? Math.min(minutes, c.diedAtSimMinutes) : minutes;
  }

  private async load(characterId: string) {
    const [character, story, state] = await Promise.all([
      repo.getCharacter(this.db, characterId),
      repo.getLifeStory(this.db, characterId),
      repo.getSimState(this.db, characterId),
    ]);
    if (!character || !story || !state) throw new HttpError(404, "not_found", "Character not found");
    return { character, story, state };
  }

  // ---------- Advancing ----------

  /** Brings the character up to the present. Safe to call on every request. */
  sync(characterId: string): Promise<Character> {
    return this.withLock(characterId, () => this.syncUnlocked(characterId));
  }

  private async syncUnlocked(characterId: string): Promise<Character> {
    const { character, story, state } = await this.load(characterId);
    if (character.status !== "active") return character;
    const target = this.simNow(character);
    if (target <= state.lastAdvancedSimMinutes) return character;

    const fromDay = simDayOf(state.lastAdvancedSimMinutes);
    const targetDay = simDayOf(target);
    const targetDayStart = targetDay * SIM_MINUTES_PER_DAY;
    const before = { needs: state.needs, money: state.money };
    let current: EngineState = state;
    let skipped = 0;

    // Pass 1: everything before today. Days nobody watched have no plan and use the routine.
    if (current.lastAdvancedSimMinutes < targetDayStart) {
      const result = await this.run(character, story, current, targetDayStart);
      if (result.death) return (await repo.getCharacter(this.db, characterId))!;
      current = result.state;
      skipped += result.skippedDays;
    }

    // Pass 2: today. This is the only day that gets a generated plan.
    const plans = await sim.getDayPlans(this.db, characterId, targetDay, targetDay);
    if (!plans.has(targetDay)) await this.createPlan(character, story, current, targetDay, target);
    const result = await this.run(character, story, current, target);
    if (result.death) return (await repo.getCharacter(this.db, characterId))!;

    if (skipped > 1) {
      const after = { needs: result.state.needs, money: result.state.money };
      await sim.upsertPendingRecap(this.db, characterId, fromDay, targetDay - 1, before, after, this.now());
    }
    return character;
  }

  /** Runs the pure engine over [state.lastAdvanced, target) and stores the outcome. */
  private async run(
    character: Character,
    story: LifeStory,
    state: EngineState,
    target: number,
  ): Promise<EngineResult> {
    const id = character.id;
    const [plans, pendingEvents, dueDecisions] = await Promise.all([
      sim.getDayPlans(this.db, id, simDayOf(state.lastAdvancedSimMinutes), simDayOf(target)),
      sim.getUnappliedEvents(this.db, id, target),
      sim.getDueDecisions(this.db, id, target),
    ]);
    const scheduled: ScheduledEffect[] = [
      ...pendingEvents.map((e) => ({
        kind: "event" as const,
        id: e.id,
        atSimMinutes: e.simMinutes,
        statDeltas: e.statDeltas,
      })),
      ...dueDecisions.map((d) => ({
        kind: "decision" as const,
        id: d.id,
        atSimMinutes: d.expiresAtSimMinutes,
        prompt: d.prompt,
        defaultOption: d.options.find((o) => o.id === d.defaultOptionId) ?? d.options[0]!,
      })),
    ];

    const result = advance({
      characterId: id,
      name: character.name,
      startAgeYears: character.startAgeYears,
      riskTolerance: character.traits.riskTolerance,
      state,
      target,
      routine: story.routineTemplate,
      plans,
      scheduled,
    });

    await this.db.tx(async (q) => {
      await sim.saveSimState(q, id, result.state);
      for (const event of result.events) await sim.insertEvent(q, id, event);
      for (const d of result.resolvedDecisions) {
        await sim.resolveDecision(q, d.id, "expired_auto", d.optionId, d.consequence);
      }
      await sim.markEventsApplied(q, result.appliedEventIds);
      if (result.death) await sim.markDeceased(q, character, result.death.atSimMinutes, result.death.cause);
    });
    return result;
  }

  /** Creates today's plan: from the LLM when available and under the cap, otherwise from the routine. */
  private async createPlan(
    character: Character,
    story: LifeStory,
    state: EngineState,
    simDay: number,
    nowMinutes: number,
  ) {
    const id = character.id;
    const dayStart = simDay * SIM_MINUTES_PER_DAY;
    const npcs = await sim.getNpcs(this.db, id);
    const [weeks, recent] = await Promise.all([
      sim.getRecentMemories(this.db, id, "week", 2),
      sim.getNotableEvents(this.db, id, Math.max(0, simDay - 3), simDay, 2, 6),
    ]);

    const generated = await orFallback(() =>
      this.gateway.call(
        "GenerateDayPlan",
        {
          name: character.name,
          facts: story.facts,
          traits: character.traits,
          ageYears: ageYearsAt(character.startAgeYears, simDay),
          simDay,
          state: { needs: state.needs, money: state.money },
          npcs: npcContext(npcs),
          memory: {
            chapter: story.chapter,
            weeks,
            days: recent.map((e) => `Day ${e.simDay}: ${e.title}`),
          },
          allowedActivityTypes: [...ACTIVITY_TYPES],
          allowedSceneKeys: [...SCENE_KEYS],
        },
        { userId: character.userId, characterId: id },
      ),
    );

    const plan: AiOutput<"GenerateDayPlan"> = generated ?? {
      blocks: story.routineTemplate,
      notableEvents: [],
      decisions: [
        {
          atMin: nowMinutes - dayStart,
          ...pick(DECISION_POOL, seededRng(id, simDay, "decision")()),
        },
      ],
    };

    const knownNpcs = new Set(npcs.map((n) => n.id));
    const blocks = plan.blocks.map((b) => ({
      ...b,
      withNpcIds: b.withNpcIds.filter((npcId) => knownNpcs.has(npcId)),
    }));

    await this.db.tx(async (q) => {
      await sim.insertDayPlan(q, id, simDay, generated ? "llm" : "template", blocks, this.now());
      for (const d of plan.decisions) {
        // Anything scheduled for earlier today is moved to now, so the player still sees it.
        const createdAt = Math.max(dayStart + d.atMin, nowMinutes);
        await sim.insertDecision(q, {
          characterId: id,
          simDay,
          prompt: d.prompt,
          options: d.options,
          defaultOptionId: d.defaultOptionId,
          createdAtSimMinutes: createdAt,
          expiresAtSimMinutes: createdAt + d.expiresAfterMin,
        });
      }
      for (const e of plan.notableEvents) {
        const at = Math.max(dayStart + e.atMin, nowMinutes);
        const block = blockAt(blocks, at % SIM_MINUTES_PER_DAY);
        await sim.insertEvent(
          q,
          id,
          {
            simMinutes: at,
            activityType: block.activityType,
            sceneKey: block.sceneKey,
            location: block.location,
            withNpcIds: block.withNpcIds,
            title: e.title,
            narrative: null,
            statDeltas: e.statDeltas,
            importance: e.importance,
            kind: "notable",
            decisionId: null,
          },
          false,
        );
      }
    });
  }

  // ---------- Reads ----------

  async getNow(characterId: string): Promise<NowResponse> {
    await this.sync(characterId);
    const { character, story, state } = await this.load(characterId);
    const simMinutes = this.simNow(character);
    const simDay = simDayOf(simMinutes);
    const living = character.status === "active" || character.status === "paused";
    const [pendingDecisions, recap] = living
      ? await Promise.all([
          sim.getOpenDecisions(this.db, characterId, simMinutes),
          sim.getUnseenRecap(this.db, characterId),
        ])
      : [[], null];

    return {
      simMinutes,
      simDay,
      ageYears: ageYearsAt(character.startAgeYears, simDay),
      status: character.status,
      currentActivity: living
        ? (state.currentActivity ?? activityAt(story.routineTemplate, simMinutes))
        : null,
      needs: state.needs,
      money: state.money,
      pendingDecisions,
      recapAvailable: recap !== null,
    };
  }

  async getDecisions(characterId: string): Promise<Decision[]> {
    const character = await this.sync(characterId);
    if (character.status === "deceased" || character.status === "draft") return [];
    return sim.getOpenDecisions(this.db, characterId, this.simNow(character));
  }

  async getTimeline(characterId: string, beforeSimMinutes: number | undefined, limit: number): Promise<TimelineResponse> {
    await this.sync(characterId);
    const { character, story } = await this.load(characterId);
    const simNow = this.simNow(character);
    const upTo = beforeSimMinutes === undefined ? simNow : Math.min(simNow, beforeSimMinutes - 1);

    const rows = await sim.getTimeline(this.db, characterId, upTo, limit + 1);
    const events = rows.slice(0, limit);
    const missing = events.filter((e) => e.narrative === null);

    if (missing.length > 0) {
      // One batched call for the newest moments; the rest get a template sentence.
      const batch = missing.slice(0, 10);
      const npcNames = new Map((await sim.getNpcs(this.db, characterId)).map((n) => [n.id, n.name]));
      const narrated = await orFallback(() =>
        this.gateway.call(
          "NarrateMoment",
          {
            name: character.name,
            facts: story.facts,
            events: batch.map((e) => ({
              id: e.id,
              title: e.title,
              activityType: e.activityType,
              location: e.location ?? "",
              withNpcs: e.withNpcIds.map((npcId) => npcNames.get(npcId) ?? "").filter(Boolean),
            })),
          },
          { userId: character.userId, characterId },
        ),
      );
      const texts = new Map(narrated?.narratives.map((n) => [n.id, n.text]));
      for (const e of missing) {
        e.narrative = texts.get(e.id) ?? templateNarrative(character.name, e.title, e.location);
        await sim.setNarrative(this.db, e.id, e.narrative);
      }
    }

    return {
      events,
      nextCursor: rows.length > limit ? events[events.length - 1]!.simMinutes : null,
    };
  }

  /** The "while you were away" recap. Delivered once, then marked as seen. */
  async getRecap(characterId: string): Promise<RecapResponse | null> {
    const character = await this.sync(characterId);
    return this.withLock(characterId, async () => {
      const recap = await sim.getUnseenRecap(this.db, characterId);
      if (!recap) return null;
      const { story } = await this.load(characterId);
      const events = await sim.getNotableEvents(this.db, characterId, recap.fromSimDay, recap.toSimDay, 3, 30);
      const resolvedEvents = events.map((e) => ({ simDay: e.simDay, title: e.title }));

      const generated = await orFallback(() =>
        this.gateway.call(
          "GenerateRecap",
          {
            name: character.name,
            ageYears: ageYearsAt(character.startAgeYears, recap.toSimDay),
            facts: story.facts,
            fromSimDay: recap.fromSimDay,
            toSimDay: recap.toSimDay,
            stateBefore: recap.stateBefore,
            stateAfter: recap.stateAfter,
            resolvedEvents,
          },
          { userId: character.userId, characterId },
        ),
      );
      const content = generated ?? templateRecap(character.name, recap.fromSimDay, recap.toSimDay, resolvedEvents);

      for (const memory of content.weekMemories) {
        await sim.insertMemory(this.db, characterId, "week", recap.fromSimDay, recap.toSimDay, memory);
      }
      await sim.markRecapSeen(this.db, recap.id, content.headline, content.highlights);
      return {
        headline: content.headline,
        highlights: content.highlights,
        fromSimDay: recap.fromSimDay,
        toSimDay: recap.toSimDay,
      };
    });
  }

  /** Generated once after death, then served from the character row. */
  async getObituary(characterId: string): Promise<ObituaryResponse> {
    await this.sync(characterId);
    return this.withLock(characterId, async () => {
      const { character, story } = await this.load(characterId);
      if (character.status !== "deceased" || !character.causeOfDeath || character.diedAtSimMinutes == null) {
        throw new HttpError(400, "bad_request", "This character is still alive");
      }
      const diedDay = simDayOf(character.diedAtSimMinutes);
      const ageAtDeath = ageYearsAt(character.startAgeYears, diedDay);
      let endingSummary = character.endingSummary;

      if (!endingSummary) {
        const [npcs, topEvents, chapterMemories, decisionsMade] = await Promise.all([
          sim.getNpcs(this.db, characterId),
          sim.getNotableEvents(this.db, characterId, 0, diedDay, 3, 12),
          sim.getRecentMemories(this.db, characterId, "week", 8),
          sim.countChosenDecisions(this.db, characterId),
        ]);
        const top = topEvents.map((e) => ({
          ageYears: ageYearsAt(character.startAgeYears, e.simDay),
          title: e.title,
        }));
        endingSummary =
          (await orFallback(() =>
            this.gateway.call(
              "GenerateObituary",
              {
                name: character.name,
                facts: story.facts,
                ageAtDeath,
                causeOfDeath: character.causeOfDeath!,
                chapterMemories,
                topEvents: top,
                npcs: npcContext(npcs),
                decisionsMade,
              },
              { userId: character.userId, characterId },
            ),
          )) ?? templateObituary(character, story, ageAtDeath, top, npcs);
        await sim.setEndingSummary(this.db, characterId, endingSummary);
      }
      return { causeOfDeath: character.causeOfDeath, endingSummary, ageAtDeath };
    });
  }

  // ---------- Writes ----------

  async choose(decisionId: string, optionId: string, userId: string) {
    const found = await sim.getDecision(this.db, decisionId);
    if (!found) throw new HttpError(404, "not_found", "Decision not found");
    const owner = await repo.getCharacter(this.db, found.characterId);
    if (!owner || owner.userId !== userId) throw new HttpError(403, "forbidden", "Not your decision");

    return this.withLock(found.characterId, async () => {
      await this.syncUnlocked(found.characterId);
      const { character, story, state } = await this.load(found.characterId);
      if (character.status === "deceased") {
        throw new HttpError(409, "character_deceased", "This character's life has ended");
      }
      if (character.status !== "active") {
        throw new HttpError(400, "bad_request", "Resume the simulation before making a decision");
      }
      const simNow = this.simNow(character);
      const decision = (await sim.getDecision(this.db, decisionId))!;
      if (
        decision.status !== "pending" ||
        decision.expiresAtSimMinutes <= simNow ||
        decision.createdAtSimMinutes > simNow
      ) {
        throw new HttpError(409, "decision_expired", "This decision is no longer open");
      }
      const option = decision.options.find((o) => o.id === optionId);
      if (!option) throw new HttpError(400, "bad_request", "Unknown option");

      const npcs = await sim.getNpcs(this.db, character.id);
      const generated = await orFallback(() =>
        this.gateway.call(
          "ResolveDecision",
          {
            name: character.name,
            facts: story.facts,
            traits: character.traits,
            state: { needs: state.needs, money: state.money },
            npcs: npcContext(npcs),
            decision: { prompt: decision.prompt, options: decision.options },
            chosenOptionId: optionId,
          },
          { userId, characterId: character.id },
        ),
      );
      const consequence: DecisionConsequence = generated ?? fallbackConsequence(character.name, option, true);
      // Only an option the player was told is high risk may end the life.
      if (option.risk !== "high") consequence.fatal = false;

      const needs = { ...state.needs };
      for (const k of NEED_KEYS) needs[k] = clamp(needs[k] + (consequence.statDeltas[k] ?? 0), 0, 100);
      const next: EngineState = {
        ...state,
        needs,
        money: state.money + Math.round(consequence.statDeltas.money ?? 0),
        healthRisk: clamp(state.healthRisk + consequence.healthRiskDelta, 0, 1),
        currentActivity: consequence.fatal ? null : state.currentActivity,
      };
      const facts = { ...story.facts, ...dropUndefined(consequence.factChanges) };
      const knownNpcs = new Set(npcs.map((n) => n.id));

      await this.db.tx(async (q) => {
        await sim.resolveDecision(q, decision.id, "chosen", optionId, consequence);
        await sim.saveSimState(q, character.id, next);
        await sim.updateFacts(q, character.id, facts);
        for (const d of consequence.npcAffinityDeltas) {
          if (knownNpcs.has(d.npcId)) await sim.addNpcAffinity(q, d.npcId, character.id, d.delta);
        }
        await sim.insertEvent(q, character.id, {
          simMinutes: simNow,
          activityType: null,
          sceneKey: null,
          location: null,
          withNpcIds: [],
          title: `Chose: ${option.label}`,
          narrative: consequence.narrative,
          statDeltas: consequence.statDeltas,
          importance: 4,
          kind: "decision_result",
          decisionId: decision.id,
        });
        if (consequence.fatal) {
          const cause = { category: "risky_decision" as const, description: consequence.narrative };
          await sim.insertEvent(q, character.id, {
            simMinutes: simNow,
            activityType: null,
            sceneKey: null,
            location: null,
            withNpcIds: [],
            title: `${character.name} died at ${ageYearsAt(character.startAgeYears, simDayOf(simNow))}`,
            narrative: cause.description,
            statDeltas: {},
            importance: 5,
            kind: "death",
            decisionId: decision.id,
          });
          await sim.markDeceased(q, character, simNow, cause);
        }
      });

      const [savedDecision, savedState] = await Promise.all([
        sim.getDecision(this.db, decision.id),
        repo.getSimState(this.db, character.id),
      ]);
      return { decision: savedDecision!, consequence, state: savedState as SimState };
    });
  }

  pause(characterId: string): Promise<Character> {
    return this.withLock(characterId, async () => {
      const character = await this.syncUnlocked(characterId);
      const fresh = (await repo.getCharacter(this.db, characterId))!;
      this.assertAlive(fresh);
      if (fresh.status !== "active") throw new HttpError(400, "bad_request", "Only an active character can be paused");
      await sim.pauseCharacter(this.db, character.id, this.now());
      return (await repo.getCharacter(this.db, characterId))!;
    });
  }

  resume(characterId: string): Promise<Character> {
    return this.withLock(characterId, async () => {
      const character = (await repo.getCharacter(this.db, characterId))!;
      this.assertAlive(character);
      if (character.status !== "paused" || !character.pausedAt) {
        throw new HttpError(400, "bad_request", "This character is not paused");
      }
      const pausedMs = this.now().getTime() - new Date(character.pausedAt).getTime();
      await sim.resumeCharacter(this.db, characterId, Math.max(0, pausedMs));
      return (await repo.getCharacter(this.db, characterId))!;
    });
  }

  /** Development only: pretend `realMinutes` of real time have passed for this character. */
  timeTravel(characterId: string, realMinutes: number): Promise<Character> {
    return this.withLock(characterId, async () => {
      const character = (await repo.getCharacter(this.db, characterId))!;
      if (!character.simStartedAt) throw new HttpError(400, "bad_request", "The simulation has not started");
      const shifted = new Date(new Date(character.simStartedAt).getTime() - realMinutes * 60_000);
      await sim.setSimStart(this.db, characterId, shifted);
      return (await repo.getCharacter(this.db, characterId))!;
    });
  }

  private assertAlive(character: Character) {
    if (character.status === "deceased") {
      throw new HttpError(409, "character_deceased", "This character's life has ended");
    }
  }
}

// ---------- Helpers and deterministic fallbacks ----------

const npcContext = (npcs: Npc[]) =>
  npcs.map((n) => ({ id: n.id, name: n.name, role: n.role, affinity: n.affinity, summary: n.summary }));

function dropUndefined<T extends object>(obj: T): Partial<T> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as Partial<T>;
}

function templateRecap(
  name: string,
  fromDay: number,
  toDay: number,
  events: { simDay: number; title: string }[],
): AiOutput<"GenerateRecap"> {
  const highlights = events.slice(-5).map((e) => ({ simDay: e.simDay, title: e.title, text: `${e.title}.` }));
  const filler = [
    { title: "Work carried on", text: `${name} kept to the usual working days.` },
    { title: "Quiet evenings", text: "Most evenings were spent at home." },
    { title: "The routine held", text: "Meals, sleep and the commute, day after day." },
  ];
  for (let i = 0; highlights.length < 3; i++) highlights.push({ simDay: fromDay + i, ...filler[i]! });
  return {
    headline: `${toDay - fromDay + 1} days passed while you were away`,
    highlights,
    weekMemories: [],
  };
}

function templateObituary(
  character: Character,
  story: LifeStory,
  ageAtDeath: number,
  topEvents: { ageYears: number; title: string }[],
  npcs: Npc[],
): EndingSummary {
  const highlights = topEvents.slice(0, 5).map((e) => ({ ...e, text: `${e.title}.` }));
  if (highlights.length === 0) {
    highlights.push({ ageYears: ageAtDeath, title: "A quiet life", text: "A life of small, steady days." });
  }
  const closest = [...npcs].sort((a, b) => b.affinity - a.affinity)[0];
  return {
    headline: `${character.name}, ${ageAtDeath}, of ${story.facts.city}`,
    obituary:
      `${character.name} of ${story.facts.city} has died at the age of ${ageAtDeath}. ` +
      `${character.causeOfDeath?.description ?? ""} ${character.name} worked as a ` +
      `${story.facts.occupation.toLowerCase()} and lived at ${story.facts.home.toLowerCase()}.`,
    highlights,
    stats: {
      yearsLived: ageAtDeath,
      careers: [story.facts.occupation],
      closestPerson: closest?.name ?? "No one in particular",
      biggestRisk: "Unknown",
    },
    legacyHook: `${character.name} always meant to ${(story.facts.goals[0] ?? "see more of the world").toLowerCase()}.`,
  };
}
