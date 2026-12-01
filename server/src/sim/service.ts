import { randomUUID } from "node:crypto";
import {
  ACTIVITY_TYPES,
  SCENE_KEYS,
  SIM_MINUTES_PER_DAY,
  ageYearsAt,
  CONFIDANT,
  GAME_DAYS_PER_MONTH,
  TRAITS,
  TRAIT_SLOTS,
  isLateHour,
  minuteOfDay,
  type TraitKey,
  NUDGE_BELOW,
  bondMilestone,
  bondRoleLabel,
  bondStatus,
  bondTier,
  bondTierIndex,
  NUDGE_COOLDOWN_MINUTES,
  NEED_KEYS,
  nudgeFor,
  nudgePrice,
  type NeedKey,
  localeContext,
  professionContext,
  packFor,
  simDayOf,
  simMinutesAt,
  type AiOutput,
  type Presenter,
  type Ripple,
  type StatDeltas,
  type StatusEffect,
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
import { activityAt, advance, blockAt, type EngineEvent, type EngineState, type ScheduledEffect } from "../engine/engine";
import { activeEffects, effectFor, effectLabel } from "../engine/effects";
import { loanDecision } from "../engine/loan";
import { pick, seededRng } from "../engine/rng";
import { HttpError } from "../errors";
import { GenerationFailedError, type LlmGateway } from "../llm/gateway";
import * as repo from "../repo";
import type { Bundle } from "../repo";
import * as batch from "../repo-batch";
import { evaluateAims, firstAims, type DayEnd } from "./aims";
import { answerOffer, behaviourOf, emptyMind, keepsakesDue, noteBehaviour, type Behaviour } from "./mind";
import type { AdvanceWrites, EventRow, NewNotification } from "../repo-batch";
import * as sim from "../repo-sim";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Runs `fn`, returning null when the LLM is unavailable so the caller can use its fallback. */
async function orFallback<T>(fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof GenerationFailedError) return null;
    throw err;
  }
}

const stored = (events: EngineEvent[]): EventRow[] => events.map((e) => ({ ...e, id: randomUUID(), applied: true }));

/**
 * Lazy simulation: nothing runs until someone reads a character. Every read first
 * brings the stored state up to the present, then answers from the database.
 *
 * The database can be a network hop away, so each operation is planned around round
 * trips: one joined read for the character, one parallel read for what an advance
 * needs, and one statement to store everything it produced.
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

  /** Loads a character with its story and state, checking it belongs to `ownerId` when given. */
  private async load(characterId: string, ownerId?: string): Promise<Bundle> {
    const bundle = await repo.loadBundle(this.db, characterId);
    if (!bundle) throw new HttpError(404, "not_found", "Character not found");
    if (ownerId && bundle.character.userId !== ownerId) throw new HttpError(403, "forbidden", "Not your character");
    return bundle;
  }

  // ---------- Advancing ----------

  /** Brings the character up to the present and returns it. Safe to call on every request. */
  sync(characterId: string, ownerId?: string): Promise<Bundle> {
    return this.withLock(characterId, () => this.syncUnlocked(characterId, ownerId));
  }

  private async syncUnlocked(characterId: string, ownerId?: string): Promise<Bundle> {
    const bundle = await this.load(characterId, ownerId);
    const { character, story } = bundle;
    if (character.status !== "active") return bundle;
    const target = this.simNow(character);
    if (target <= bundle.state.lastAdvancedSimMinutes) {
      // The very first read of a life: nothing to simulate yet, but it needs its first Want and Fear.
      if (bundle.state.aims) return bundle;
      const people = await sim.getNpcs(this.db, characterId);
      const aims = firstAims({ characterId, locale: character.locale, money: bundle.state.money, people, dayEnds: [] });
      await batch.saveAims(this.db, characterId, aims);
      return { ...bundle, state: { ...bundle.state, aims } };
    }

    const fromDay = simDayOf(bundle.state.lastAdvancedSimMinutes);
    const targetDay = simDayOf(target);
    const targetDayStart = targetDay * SIM_MINUTES_PER_DAY;

    // Everything the engine needs, in one parallel round trip.
    const [plans, pendingEvents, dueDecisions, npcs] = await Promise.all([
      sim.getDayPlans(this.db, characterId, fromDay, targetDay),
      sim.getUnappliedEvents(this.db, characterId, target),
      sim.getDueDecisions(this.db, characterId, target),
      sim.getNpcs(this.db, characterId),
    ]);
    const npcRoles = Object.fromEntries(npcs.map((n) => [n.id, n.role]));
    const npcNames = new Map(npcs.map((n) => [n.id, n.name]));
    const moneyScale = packFor(character.locale).moneyScale;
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
        defaultOutcome: d.defaultOutcome,
      })),
    ];

    const before = { needs: bundle.state.needs, money: bundle.state.money };
    const writes: AdvanceWrites = {
      state: bundle.state,
      plan: null,
      newDecisions: [],
      events: [],
      resolvedDecisions: [],
      appliedEventIds: [],
      npcDeltas: [],
      notifications: [],
    };
    const missed: NewNotification[] = [];
    let skipped = 0;
    const dayEnds: DayEnd[] = [];
    let months = 0;
    let death: ReturnType<typeof advance>["death"] = null;

    const step = (until: number, effects: ScheduledEffect[]) => {
      const result = advance({
        characterId,
        name: character.name,
        startAgeYears: character.startAgeYears,
        riskTolerance: character.traits.riskTolerance,
        state: writes.state,
        target: until,
        routine: story.routineTemplate,
        plans,
        scheduled: effects,
        locale: character.locale,
        profession: character.profession,
        moneyScale,
        npcRoles,
        traits: (bundle.state.mind?.traits ?? []).map((t) => t.key),
      });
      writes.state = result.state;
      writes.events.push(...stored(result.events));
      writes.resolvedDecisions.push(...result.resolvedDecisions);
      // What the player missed: choices made alone, and notable things nobody was watching.
      for (const r of result.resolvedDecisions) {
        const decision = dueDecisions.find((d) => d.id === r.id);
        const chosen = decision?.options.find((o) => o.id === r.optionId);
        for (const a of r.consequence.npcAffinityDeltas) {
          if (npcNames.has(a.npcId)) writes.npcDeltas.push({ id: a.npcId, delta: a.delta });
        }
        missed.push({
          id: randomUUID(),
          userId: character.userId,
          kind: "acted_alone",
          title: `${character.name} decided alone`,
          body: chosen ? `"${chosen.label}". ${firstSentence(r.consequence.narrative)}` : firstSentence(r.consequence.narrative),
          decisionId: r.id,
          payload: {
            prompt: decision?.prompt,
            presenterName: decision?.presenter.npcId ? (npcNames.get(decision.presenter.npcId) ?? null) : null,
            chosenLabel: chosen?.label,
            narrative: r.consequence.narrative,
            ripple: rippleOf(r.consequence.statDeltas, r.consequence.npcAffinityDeltas, npcNames, r.effect),
          },
          dueSimMinutes: r.atSimMinutes,
        });
      }
      for (const e of result.events) {
        if (e.kind !== "notable" || e.importance < 3) continue;
        missed.push({
          id: randomUUID(),
          userId: character.userId,
          kind: "major_event",
          title: e.title,
          body: `It happened while you were away.`,
          decisionId: null,
          payload: { ripple: rippleOf(e.statDeltas, [], npcNames, null) },
          dueSimMinutes: e.simMinutes,
        });
      }
      writes.appliedEventIds.push(...result.appliedEventIds);
      skipped += result.skippedDays;
      dayEnds.push(...result.dayEnds);
      months += result.monthsElapsed;
      death = result.death;
    };

    // Pass 1: everything before today. Days nobody watched have no plan and use the routine.
    if (writes.state.lastAdvancedSimMinutes < targetDayStart) {
      step(targetDayStart, scheduled.filter((s) => s.atSimMinutes < targetDayStart));
    }

    // Pass 2: today. This is the only day that gets a generated plan.
    if (!death) {
      if (!plans.has(targetDay)) {
        const made = await this.makePlan(character, story, writes.state, targetDay, target);
        plans.set(targetDay, made.blocks);
        writes.plan = { simDay: targetDay, source: made.source, blocks: made.blocks, createdAt: this.now() };
        writes.newDecisions = made.decisions;
        // Nothing created here takes effect before `target`, so the engine does not need to see it yet.
        writes.events.push(...made.events);
        for (const d of made.decisions) {
          writes.notifications.push({
            id: randomUUID(),
            userId: character.userId,
            kind: "crossroads_open",
            title: `A crossroads for ${character.name}`,
            body: d.line ?? d.prompt,
            decisionId: d.id,
            payload: { prompt: d.prompt, presenterName: d.presenter.npcId ? (npcNames.get(d.presenter.npcId) ?? null) : null },
            dueSimMinutes: d.createdAtSimMinutes,
          });
        }
      }
      step(target, scheduled.filter((s) => s.atSimMinutes >= targetDayStart));
    }

    // Bonds and aims: what the days just simulated did to the people around them, and to
    // the one thing they want and the one thing they fear.
    let aims = bundle.state.aims ?? null;
    let mind = bundle.state.mind ?? null;
    let keepsakes = bundle.state.keepsakes ?? [];
    let aimsChanged = false;
    void aimsChanged;
    if (!death) {
      const at = Math.max(0, writes.state.lastAdvancedSimMinutes - 1);
      const milestone = (title: string, narrative: string, statDeltas: StatDeltas = {}) => {
        writes.events.push(
          ...stored([{ simMinutes: at, activityType: null, sceneKey: null, location: null, withNpcIds: [], title, narrative, statDeltas, importance: 3, kind: "notable", decisionId: null }]),
        );
        missed.push({
          id: randomUUID(),
          userId: character.userId,
          kind: "major_event",
          title,
          body: narrative,
          decisionId: null,
          payload: { narrative, ripple: rippleOf(statDeltas, [], npcNames, null) },
          dueSimMinutes: at,
        });
      };

      // Time heals: a strained bond eases by a point each month, as far as civil.
      if (months > 0) {
        for (const n of npcs) {
          if (n.affinity <= -4) writes.npcDeltas.push({ id: n.id, delta: Math.min(months, -3 - n.affinity) });
        }
      }
      const moved = new Map<string, number>();
      for (const d of writes.npcDeltas) moved.set(d.id, (moved.get(d.id) ?? 0) + d.delta);
      const people = npcs.map((n) => ({ id: n.id, name: n.name, role: n.role, affinity: clamp(n.affinity + (moved.get(n.id) ?? 0), -100, 100) }));
      for (const n of npcs) {
        const now = people.find((p) => p.id === n.id)!;
        const crossed = bondMilestone(n.affinity, now.affinity, n.name, character.name);
        if (crossed) milestone(crossed.title, crossed.narrative);
      }

      const checked = evaluateAims(aims, { characterId, locale: character.locale, money: writes.state.money, people, dayEnds });
      for (const outcome of checked.outcomes) {
        if (outcome.type === "want") {
          writes.state.needs = { ...writes.state.needs, mood: clamp(writes.state.needs.mood + 10, 0, 100) };
          writes.state.effects = [{ kind: "inspired", untilSimMinutes: at + SIM_MINUTES_PER_DAY, label: effectLabel("inspired"), sourceDecisionId: null }];
          milestone(`Got there: ${outcome.text}`, `${character.name} wanted this, and it happened. A good day.`, { mood: 10 });
        } else {
          writes.state.needs = { ...writes.state.needs, mood: clamp(writes.state.needs.mood - 8, 0, 100) };
          milestone(`It happened: ${outcome.text}`, `The thing ${character.name} was afraid of. It stings, and it will pass.`, { mood: -8 });
        }
      }
      aims = checked.aims;
      aimsChanged = checked.changed;
      if (aimsChanged) writes.aims = aims;

      // Patterns: what these days, and the choices made alone in them, say about who they are becoming.
      const seen: Required<Omit<Behaviour, "debtSeen">> & { debtSeen: boolean } = {
        late: dayEnds.filter((d) => d.lateNight).length,
        pushed: dayEnds.filter((d) => d.workedTired).length,
        hustle: checked.outcomes.filter((o) => o.type === "want" && o.text.startsWith("Save ")).length * 2,
        people: 0,
        debtSeen: (writes.state.debtDays ?? 0) >= 2,
      };
      for (const r of writes.resolvedDecisions) {
        const said = behaviourOf(r.consequence);
        seen.hustle += said.hustle ?? 0;
        seen.people += said.people ?? 0;
        seen.pushed += said.pushed ?? 0;
      }
      const noted = noteBehaviour(mind ?? emptyMind(), seen);
      for (const key of noted.offered) {
        writes.events.push(
          ...stored([{ simMinutes: at, activityType: null, sceneKey: null, location: null, withNpcIds: [], title: `A pattern: ${TRAITS[key].name}`, narrative: `${TRAITS[key].earnedBy}. It is in the Mind tab, if it fits.`, statDeltas: {}, importance: 2, kind: "notable", decisionId: null }]),
        );
      }
      if (JSON.stringify(noted.mind) !== JSON.stringify(mind)) writes.mind = noted.mind;
      mind = noted.mind;

      // Keepsakes: what has earned a place in the room.
      const today = simDayOf(at);
      const fresh = keepsakesDue(keepsakes, {
        locale: character.locale,
        characterName: character.name,
        simDay: today,
        ageYears: ageYearsAt(character.startAgeYears, today),
        startAgeYears: character.startAgeYears,
        money: writes.state.money,
        employer: story.facts.employer,
        people,
        wantsDone: aims.wantsDone,
        debtSeen: mind.debtSeen,
      });
      for (const k of fresh) milestone(`A keepsake: ${k.name}`, `${k.from}. It has a place in the room now.`);
      if (fresh.length) {
        keepsakes = [...keepsakes, ...fresh];
        writes.keepsakes = keepsakes;
      }
    }

    // Keep the most recent missed moments; a long absence should not flood the queue.
    writes.notifications.push(...missed.sort((a, b) => b.dueSimMinutes - a.dueSimMinutes).slice(0, 6));

    const finalDeath = death as ReturnType<typeof advance>["death"];
    if (finalDeath) {
      await this.db.tx(async (q) => {
        await batch.persistAdvance(q, characterId, writes, this.now());
        await sim.markDeceased(q, character, finalDeath.atSimMinutes, finalDeath.cause);
      });
      return this.load(characterId);
    }

    const after = { needs: writes.state.needs, money: writes.state.money };
    await Promise.all([
      batch.persistAdvance(this.db, characterId, writes, this.now()),
      skipped > 1
        ? batch.upsertPendingRecap(this.db, randomUUID(), characterId, fromDay, targetDay - 1, before, after, this.now())
        : null,
    ]);
    return { character, story, state: { ...writes.state, characterId, debtDays: writes.state.debtDays ?? 0, aims, mind, keepsakes } };
  }

  /** Builds today's plan: from the LLM when available and under the cap, otherwise from the routine. */
  private async makePlan(character: Character, story: LifeStory, state: EngineState, simDay: number, nowMinutes: number) {
    const id = character.id;
    const dayStart = simDay * SIM_MINUTES_PER_DAY;
    const [npcs, weeks, recent] = await Promise.all([
      sim.getNpcs(this.db, id),
      sim.getRecentMemories(this.db, id, "week", 2),
      // A week of what mattered: the last three days go to the model as memory, and the
      // choices from all seven keep the same dilemma from coming round again.
      sim.getNotableEvents(this.db, id, Math.max(0, simDay - 7), simDay, 2, 24),
    ]);
    const lastDays = recent.filter((e) => e.simDay >= simDay - 3).slice(-6);
    const recentChoices = recent
      .filter((e) => e.kind === "decision_result")
      .map((e) => e.title.replace(/^(Chose|Decided alone): /, ""));

    const generated = await orFallback(() =>
      this.gateway.call(
        "GenerateDayPlan",
        {
          locale: localeContext(character.locale),
          profession: professionContext(character.profession),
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
            days: lastDays.map((e) => `Day ${e.simDay}: ${e.title}`),
            recentChoices,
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
          presenter: { kind: "phone" },
        },
      ],
    };

    // One major crossroads a day. Two days running with nothing in the bank, and it is the call from home.
    const family = npcs.find((n) => n.role === "family" && n.alive !== false) ?? null;
    // Their closest Confidant outside the family, if they have one.
    const confidant =
      npcs
        .filter((n) => n.role !== "family" && n.alive !== false && bondTierIndex(n.affinity) === CONFIDANT)
        .sort((a, b) => b.affinity - a.affinity)[0] ?? null;
    const inDebt = (state.debtDays ?? 0) >= 2 && (state.debtDays ?? 0) % 3 === 2;
    const todaysDecisions = inDebt
      ? [loanDecision(character.name, state.money, character.locale, family ? { id: family.id, name: family.name } : null, nowMinutes - dayStart, confidant ? { id: confidant.id, name: confidant.name } : null)]
      : plan.decisions.slice(0, 1);

    const knownNpcs = new Set(npcs.map((n) => n.id));
    const blocks = plan.blocks.map((b) => ({
      ...b,
      withNpcIds: b.withNpcIds.filter((npcId) => knownNpcs.has(npcId)),
    }));

    return {
      source: generated ? ("llm" as const) : ("template" as const),
      blocks,
      // Anything scheduled for earlier today is moved to now, so the player still sees it.
      decisions: todaysDecisions.map((d) => {
        const createdAt = Math.max(dayStart + d.atMin, nowMinutes);
        // A presenter the story does not know becomes "nobody in particular".
        const presenter: Presenter =
          d.presenter?.kind === "npc"
            ? d.presenter.npcId && knownNpcs.has(d.presenter.npcId)
              ? { kind: "npc", npcId: d.presenter.npcId }
              : { kind: "self" }
            : { kind: d.presenter?.kind ?? "self" };
        const alone = d.defaultOutcome
          ? {
              ...d.defaultOutcome,
              npcAffinityDeltas: (d.defaultOutcome.npcAffinityDeltas ?? []).filter((a) => knownNpcs.has(a.npcId)),
            }
          : null;
        return {
          id: randomUUID(),
          characterId: id,
          simDay,
          prompt: d.prompt,
          options: d.options,
          defaultOptionId: d.defaultOptionId,
          presenter,
          line: (d.line ?? firstSentence(d.prompt)).slice(0, 120),
          defaultOutcome: alone,
          createdAtSimMinutes: createdAt,
          expiresAtSimMinutes: createdAt + d.expiresAfterMin,
        };
      }),
      events: plan.notableEvents.map((e): EventRow => {
        const at = Math.max(dayStart + e.atMin, nowMinutes);
        const block = blockAt(blocks, at % SIM_MINUTES_PER_DAY);
        return {
          id: randomUUID(),
          applied: false,
          simMinutes: at,
          // Not an activity: it is something that happened during one, so it is narrated on its own terms.
          activityType: null,
          sceneKey: block.sceneKey,
          location: block.location,
          withNpcIds: [],
          title: e.title,
          narrative: e.text ?? null,
          statDeltas: e.statDeltas,
          importance: e.importance,
          kind: "notable",
          decisionId: null,
        };
      }),
    };
  }

  // ---------- Reads ----------

  async getBundle(characterId: string, ownerId: string): Promise<Bundle> {
    return this.sync(characterId, ownerId);
  }

  async getNow(characterId: string, ownerId?: string): Promise<NowResponse> {
    const { character, story, state } = await this.sync(characterId, ownerId);
    const simMinutes = this.simNow(character);
    const simDay = simDayOf(simMinutes);
    const living = character.status === "active" || character.status === "paused";
    const [pendingDecisions, recap, notifications, npcs, latestEntry] = await Promise.all([
      living ? sim.getOpenDecisions(this.db, characterId, simMinutes) : [],
      living ? sim.getUnseenRecap(this.db, characterId) : null,
      living ? sim.getUnreadNotifications(this.db, characterId, simMinutes) : [],
      sim.getNpcs(this.db, characterId),
      sim.getLatestEntry(this.db, characterId, simMinutes),
    ]);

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
      locale: character.locale,
      profession: character.profession,
      lowCash: state.money < packFor(character.locale).lowCash,
      daysToPayday: GAME_DAYS_PER_MONTH - (simDay % GAME_DAYS_PER_MONTH),
      effects: living ? activeEffects(state.effects, state.needs.energy, simMinutes) : [],
      people: npcs.map((n) => {
        const tier = bondTier(n.affinity);
        return {
          id: n.id,
          name: n.name,
          role: n.role,
          affinity: n.affinity,
          tier: tier.id,
          tierLabel: tier.label,
          roleLabel: bondRoleLabel(n.role, story.facts.employer, n.summary),
          status: bondStatus(n.affinity, n.name, character.name),
        };
      }),
      keepsakes: state.keepsakes ?? [],
      mind: {
        slots: TRAIT_SLOTS,
        traits: (state.mind?.traits ?? []).map((t) => ({ ...t, earnedBy: TRAITS[t.key].earnedBy, effect: TRAITS[t.key].effect })),
        offers: living ? (state.mind?.offers ?? []).map((key) => ({ key, name: TRAITS[key].name, earnedBy: TRAITS[key].earnedBy, effect: TRAITS[key].effect })) : [],
      },
      want: living && state.aims ? { text: state.aims.want.text } : null,
      fear: living && state.aims ? { text: state.aims.fear.text } : null,
      latestEntry,
      notifications,
    };
  }

  async getDecisions(characterId: string, ownerId?: string): Promise<Decision[]> {
    const { character } = await this.sync(characterId, ownerId);
    if (character.status === "deceased" || character.status === "draft") return [];
    return sim.getOpenDecisions(this.db, characterId, this.simNow(character));
  }

  async getTimeline(
    characterId: string,
    beforeSimMinutes: number | undefined,
    limit: number,
    ownerId?: string,
  ): Promise<TimelineResponse> {
    const { character, story } = await this.sync(characterId, ownerId);
    const simNow = this.simNow(character);
    const upTo = beforeSimMinutes === undefined ? simNow : Math.min(simNow, beforeSimMinutes - 1);

    const rows = await sim.getTimeline(this.db, characterId, upTo, limit + 1);
    const events = rows.slice(0, limit);
    const missing = events.filter((e) => e.narrative === null);

    if (missing.length > 0) {
      // One batched call for the newest moments; the rest get a template sentence.
      const batchOfTen = missing.slice(0, 10);
      const needNames = batchOfTen.some((e) => e.withNpcIds.length > 0);
      const npcNames = new Map((needNames ? await sim.getNpcs(this.db, characterId) : []).map((n) => [n.id, n.name]));
      const narrated = await orFallback(() =>
        this.gateway.call(
          "NarrateMoment",
          {
            locale: localeContext(character.locale),
            name: character.name,
            facts: story.facts,
            events: batchOfTen.map((e) => ({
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
      }
      await batch.setNarratives(
        this.db,
        missing.map((e) => ({ id: e.id, text: e.narrative! })),
      );
    }

    return {
      events,
      nextCursor: rows.length > limit ? events[events.length - 1]!.simMinutes : null,
    };
  }

  /** The "while you were away" recap. Delivered once, then marked as seen. */
  async getRecap(characterId: string, ownerId?: string): Promise<RecapResponse | null> {
    const { character, story } = await this.sync(characterId, ownerId);
    return this.withLock(characterId, async () => {
      const recap = await sim.getUnseenRecap(this.db, characterId);
      if (!recap) return null;
      const events = await sim.getNotableEvents(this.db, characterId, recap.fromSimDay, recap.toSimDay, 3, 30);
      const resolvedEvents = events.map((e) => ({ simDay: e.simDay, title: e.title }));

      const generated = await orFallback(() =>
        this.gateway.call(
          "GenerateRecap",
          {
            locale: localeContext(character.locale),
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

      await Promise.all([
        sim.markRecapSeen(this.db, recap.id, content.headline, content.highlights),
        ...content.weekMemories.map((memory) =>
          sim.insertMemory(this.db, characterId, "week", recap.fromSimDay, recap.toSimDay, memory),
        ),
      ]);
      return {
        headline: content.headline,
        highlights: content.highlights,
        fromSimDay: recap.fromSimDay,
        toSimDay: recap.toSimDay,
      };
    });
  }

  /** Generated once after death, then served from the character row. */
  async getObituary(characterId: string, ownerId?: string): Promise<ObituaryResponse> {
    await this.sync(characterId, ownerId);
    return this.withLock(characterId, async () => {
      const { character, story, state: finalState } = await this.load(characterId);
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
                locale: localeContext(character.locale),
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
      return {
        causeOfDeath: character.causeOfDeath,
        endingSummary,
        ageAtDeath,
        keepsakes: finalState.keepsakes ?? [],
        traits: (finalState.mind?.traits ?? []).map((t) => t.name),
      };
    });
  }

  // ---------- Writes ----------

  /** Takes an offered trait to heart, or sets it aside for good. */
  async answerTrait(characterId: string, key: TraitKey, accept: boolean, ownerId: string) {
    return this.withLock(characterId, async () => {
      const { character, state } = await this.syncUnlocked(characterId, ownerId);
      if (character.status !== "active" && character.status !== "paused") throw new HttpError(400, "bad_request", "This life has ended");
      const answered = answerOffer(state.mind ?? emptyMind(), key, accept, simDayOf(this.simNow(character)));
      if (!answered) throw new HttpError(400, "bad_request", "That trait is not on offer");
      await batch.saveMind(this.db, characterId, answered);
      return { traits: answered.traits.map((t) => t.name), offers: answered.offers };
    });
  }

  /** A need nudge: one small thing done right now for a need that is running low. */
  async nudge(characterId: string, need: NeedKey, ownerId: string) {
    return this.withLock(characterId, async () => {
      const { character, state } = await this.syncUnlocked(characterId, ownerId);
      if (character.status !== "active") throw new HttpError(400, "bad_request", "Only a running life can be nudged");
      if (state.currentActivity?.type === "sleep") throw new HttpError(400, "bad_request", `${character.name} is asleep`);
      if (state.needs[need] >= NUDGE_BELOW) throw new HttpError(400, "bad_request", "That need is fine for now");

      const simNow = this.simNow(character);
      const paid = nudgeFor(need, Number.MAX_SAFE_INTEGER, character.locale);
      const free = nudgeFor(need, -1, character.locale);
      const last = await batch.lastNudgeAt(this.db, characterId, [paid.key, free.key]);
      if (last !== null && simNow < last + NUDGE_COOLDOWN_MINUTES) {
        throw new HttpError(400, "bad_request", "Just did that. Give it a little while.");
      }

      const option = nudgeFor(need, state.money, character.locale);
      const price = nudgePrice(option, character.locale);
      const needs = { ...state.needs };
      const statDeltas: StatDeltas = {};
      for (const key of NEED_KEYS) {
        const gain = option.gains[key];
        if (!gain) continue;
        const next = Math.min(100, Math.max(0, needs[key] + gain));
        statDeltas[key] = Math.round((next - needs[key]) * 10) / 10;
        needs[key] = next;
      }
      if (price) statDeltas.money = -price;
      const money = state.money - price;

      const event: EventRow = {
        id: randomUUID(),
        applied: true,
        simMinutes: simNow,
        activityType: null,
        sceneKey: null,
        location: null,
        withNpcIds: [],
        title: option.diary,
        narrative: null,
        statDeltas,
        importance: 1,
        kind: "nudge_result",
        decisionId: null,
      };
      const nudgeId = randomUUID();
      const lateNudge = isLateHour(minuteOfDay(simNow)) ? noteBehaviour(state.mind ?? emptyMind(), { late: 1 }).mind : null;
      await Promise.all([
        batch.persistNudge(this.db, characterId, { needs, money, event, nudgeId, text: option.key }),
        lateNudge ? batch.saveMind(this.db, characterId, lateNudge) : null,
      ]);
      return {
        nudge: { id: nudgeId, characterId, text: option.label, createdAtSimMinutes: simNow, outcome: "followed" as const, eventId: event.id },
        event: { ...event, characterId, simDay: simDayOf(simNow) },
        needs,
        money,
        statDeltas,
        readyAtSimMinutes: simNow + NUDGE_COOLDOWN_MINUTES,
      };
    });
  }

  async choose(decisionId: string, optionId: string, userId: string) {
    const found = await sim.getDecision(this.db, decisionId);
    if (!found) throw new HttpError(404, "not_found", "Decision not found");

    return this.withLock(found.characterId, async () => {
      // Advancing first matters: the decision may have expired since the player saw it.
      const { character, story, state } = await this.syncUnlocked(found.characterId, userId);
      if (character.status === "deceased") {
        throw new HttpError(409, "character_deceased", "This character's life has ended");
      }
      if (character.status !== "active") {
        throw new HttpError(400, "bad_request", "Resume the simulation before making a decision");
      }
      const simNow = this.simNow(character);
      const [fresh, npcs] = await Promise.all([
        sim.getDecision(this.db, decisionId),
        sim.getNpcs(this.db, character.id),
      ]);
      const decision = fresh!;
      if (
        decision.status !== "pending" ||
        decision.expiresAtSimMinutes <= simNow ||
        decision.createdAtSimMinutes > simNow
      ) {
        throw new HttpError(409, "decision_expired", "This decision is no longer open");
      }
      const option = decision.options.find((o) => o.id === optionId);
      if (!option) throw new HttpError(400, "bad_request", "Unknown option");

      const generated = await orFallback(() =>
        this.gateway.call(
          "ResolveDecision",
          {
            locale: localeContext(character.locale),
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

      const npcRoles = Object.fromEntries(npcs.map((n) => [n.id, n.role]));
      const npcNames = new Map(npcs.map((n) => [n.id, n.name]));
      const effect = consequence.fatal ? null : effectFor(consequence, npcRoles, simNow, decision.id);
      const crossings = consequence.fatal
        ? []
        : consequence.npcAffinityDeltas.flatMap((d) => {
            const npc = npcs.find((n) => n.id === d.npcId);
            const crossed = npc ? bondMilestone(npc.affinity, clamp(npc.affinity + d.delta, -100, 100), npc.name, character.name) : null;
            return crossed && npc ? [{ npcId: npc.id, ...crossed }] : [];
          });
      const ripple = rippleOf(consequence.statDeltas, consequence.npcAffinityDeltas, npcNames, effect, new Map(crossings.map((c) => [c.npcId, c.tier])));

      const needs = { ...state.needs };
      for (const k of NEED_KEYS) needs[k] = clamp(needs[k] + (consequence.statDeltas[k] ?? 0), 0, 100);
      const chosenMind = consequence.fatal
        ? null
        : noteBehaviour(state.mind ?? emptyMind(), { ...behaviourOf(consequence), late: isLateHour(minuteOfDay(simNow)) ? 1 : 0 });
      const next: SimState = {
        ...state,
        mind: chosenMind?.mind ?? state.mind ?? null,
        effects: consequence.fatal ? [] : effect ? [effect] : state.effects.filter((e) => e.untilSimMinutes > simNow),
        needs,
        money: state.money + Math.round(consequence.statDeltas.money ?? 0),
        healthRisk: clamp(state.healthRisk + consequence.healthRiskDelta, 0, 1),
        currentActivity: consequence.fatal ? null : state.currentActivity,
      };
      const knownNpcs = new Set(npcs.map((n) => n.id));
      const blank = { activityType: null, sceneKey: null, location: null, withNpcIds: [], importance: 4 };
      const events: EngineEvent[] = [
        {
          ...blank,
          simMinutes: simNow,
          title: `Chose: ${option.label}`,
          narrative: consequence.narrative,
          statDeltas: consequence.statDeltas,
          kind: "decision_result",
          decisionId: decision.id,
        },
      ];
      for (const c of crossings) {
        events.push({ ...blank, simMinutes: simNow, title: c.title, narrative: c.narrative, statDeltas: {}, importance: 3, kind: "notable", decisionId: null });
      }
      for (const key of chosenMind?.offered ?? []) {
        events.push({ ...blank, simMinutes: simNow, title: `A pattern: ${TRAITS[key].name}`, narrative: `${TRAITS[key].earnedBy}. It is in the Mind tab, if it fits.`, statDeltas: {}, importance: 2, kind: "notable", decisionId: null });
      }
      const cause = { category: "risky_decision" as const, description: consequence.narrative };
      if (consequence.fatal) {
        events.push({
          ...blank,
          simMinutes: simNow,
          title: `${character.name} died at ${ageYearsAt(character.startAgeYears, simDayOf(simNow))}`,
          narrative: cause.description,
          statDeltas: {},
          importance: 5,
          kind: "death",
          decisionId: decision.id,
        });
      }

      const writes = {
        decision,
        optionId,
        consequence,
        needs: next.needs,
        money: next.money,
        healthRisk: next.healthRisk,
        currentActivity: next.currentActivity,
        effects: next.effects,
        facts: { ...story.facts, ...dropUndefined(consequence.factChanges) },
        npcDeltas: consequence.npcAffinityDeltas
          .filter((d) => knownNpcs.has(d.npcId))
          .map((d) => ({ id: d.npcId, delta: d.delta })),
        events: stored(events),
      };
      if (consequence.fatal) {
        await this.db.tx(async (q) => {
          await batch.persistChoice(q, character.id, writes);
          await sim.markDeceased(q, character, simNow, cause);
        });
      } else {
        await Promise.all([
          batch.persistChoice(this.db, character.id, writes),
          chosenMind ? batch.saveMind(this.db, character.id, chosenMind.mind) : null,
        ]);
      }

      return {
        decision: { ...decision, status: "chosen" as const, chosenOptionId: optionId, consequence },
        consequence,
        state: next,
        ripple,
      };
    });
  }

  pause(characterId: string): Promise<Character> {
    return this.withLock(characterId, async () => {
      const { character } = await this.syncUnlocked(characterId);
      this.assertAlive(character);
      if (character.status !== "active") throw new HttpError(400, "bad_request", "Only an active character can be paused");
      const pausedAt = this.now();
      await sim.pauseCharacter(this.db, characterId, pausedAt);
      return { ...character, status: "paused", pausedAt: pausedAt.toISOString() };
    });
  }

  resume(characterId: string): Promise<Character> {
    return this.withLock(characterId, async () => {
      const { character } = await this.load(characterId);
      this.assertAlive(character);
      if (character.status !== "paused" || !character.pausedAt) {
        throw new HttpError(400, "bad_request", "This character is not paused");
      }
      const pausedMs = Math.max(0, this.now().getTime() - new Date(character.pausedAt).getTime());
      await sim.resumeCharacter(this.db, characterId, pausedMs);
      return { ...character, status: "active", pausedAt: null, totalPausedMs: character.totalPausedMs + Math.round(pausedMs) };
    });
  }

  /** Development and demo only: pretend `realMinutes` of real time have passed for this character. */
  timeTravel(characterId: string, ownerId: string, realMinutes: number): Promise<Character> {
    return this.withLock(characterId, async () => {
      const character = await batch.shiftSimStart(this.db, characterId, ownerId, realMinutes * 60_000);
      if (!character) throw new HttpError(404, "not_found", "No running simulation found for this character");
      return character;
    });
  }

  private assertAlive(character: Character) {
    if (character.status === "deceased") {
      throw new HttpError(409, "character_deceased", "This character's life has ended");
    }
  }
}

// ---------- Helpers and deterministic fallbacks ----------

const firstSentence = (text: string) => {
  const match = text.match(/^.*?[.!?](\s|$)/);
  return (match ? match[0] : text).trim();
};

/** Everything an outcome changed, with people named, ready for the ripple pill and the Catch-Up Card. */
function rippleOf(
  statDeltas: StatDeltas,
  affinity: { npcId: string; delta: number }[],
  npcNames: Map<string, string>,
  effect: StatusEffect | null,
  /** Tier labels for bonds this change carried into a new tier, by NPC id. */
  crossed: Map<string, string> = new Map(),
): Ripple {
  return {
    statDeltas,
    people: affinity
      .filter((a) => npcNames.has(a.npcId) && a.delta !== 0)
      .map((a) => ({ name: npcNames.get(a.npcId)!.split(" ")[0]!, delta: a.delta, ...(crossed.has(a.npcId) ? { tier: crossed.get(a.npcId)! } : {}) })),
    effect,
  };
}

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
