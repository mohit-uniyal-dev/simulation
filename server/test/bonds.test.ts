import { afterEach, describe, expect, it } from "vitest";
import {
  BOND_TIERS,
  NowResponseSchema,
  SIM_MINUTES_PER_DAY,
  bondMilestone,
  bondRoleLabel,
  bondStatus,
  bondTier,
  bondTierIndex,
  localeContext,
  seedBond,
  type Aims,
} from "@sim/shared";
import { confidantIn, isLoanDecision, loanDecision, loanOutcome } from "../src/engine/loan";
import { resolveDecision } from "../src/llm/demoLifeStory";
import { evaluateAims, firstAims, type AimContext, type Person } from "../src/sim/aims";
import { MIN, makeWorld, mockWith, type World } from "./helpers";

let world: World | undefined;
afterEach(async () => {
  await world?.close();
  world = undefined;
});

const now = async (id: string) => NowResponseSchema.parse((await world!.get(`/characters/${id}/now`)).body);
const timeline = async (id: string) => ((await world!.get(`/characters/${id}/timeline?limit=100`)).body.events as { title: string; narrative: string | null; kind: string; importance: number }[]);

/** A provider whose decisions always move one named person by a set amount. */
const moving = (who: string, delta: number) =>
  mockWith("ResolveDecision", (input) => ({
    narrative: "It changed things between them, one way or the other, and both of them knew it.",
    statDeltas: { mood: 2 },
    npcAffinityDeltas: [{ npcId: input.npcs.find((n: { name: string }) => n.name.startsWith(who)).id, delta }],
    factChanges: {},
    healthRiskDelta: 0,
    fatal: false,
  }));

describe("bond tiers", () => {
  it("maps affinity onto five tiers at the agreed thresholds", () => {
    const tierAt = (a: number) => bondTier(a).label;
    expect([-40, -15].map(tierAt)).toEqual(["Estranged", "Estranged"]);
    expect([-14, -4].map(tierAt)).toEqual(["Tense", "Tense"]);
    expect([-3, 0, 7].map(tierAt)).toEqual(["Acquaintance", "Acquaintance", "Acquaintance"]);
    expect([8, 19].map(tierAt)).toEqual(["Close Friend", "Close Friend"]);
    expect([20, 90].map(tierAt)).toEqual(["Confidant", "Confidant"]);
    expect(BOND_TIERS).toHaveLength(5);
    // Stories describe people on a -100..100 scale; it is stored at a quarter of that.
    expect([75, 70, 20, -15].map(seedBond)).toEqual([19, 18, 5, -4]);
  });

  it("words a crossing in both directions, and nothing when the tier holds", () => {
    expect(bondMilestone(18, 21, "Tanvi Deshpande", "Asha")).toMatchObject({ title: "Tanvi is a Confidant now", up: true, tier: "Confidant" });
    expect(bondMilestone(5, 9, "Raghav Iyer", "Asha")!.title).toBe("Raghav has become a Close Friend");
    expect(bondMilestone(-4, -16, "Vikram Malhotra", "Asha")).toMatchObject({ title: "Vikram and Asha are Estranged", up: false });
    expect(bondMilestone(2, -5, "Kiran Rao", "Asha")!.title).toBe("Things have turned Tense with Kiran");
    expect(bondMilestone(-6, -2, "Vikram Malhotra", "Asha")!.title).toBe("Things have thawed with Vikram");
    expect(bondMilestone(9, 12, "Raghav Iyer", "Asha")).toBeNull();
    expect(bondStatus(21, "Tanvi Deshpande", "Asha")).toContain("calls first");
    expect(bondRoleLabel("colleague", "Kaveri Design Studio", "x")).toBe("Colleague · Kaveri Design Studio");
    expect(bondRoleLabel("family", "Kaveri Design Studio", "x")).toBe("Family");
    expect(bondRoleLabel("other", "Kaveri", "Runs the counter at Kaapi Katte. Remembers every order.")).toBe("Runs the counter at Kaapi Katte");
  });

  it("starts a life with a spread of tiers, a role and a line for each person", async () => {
    world = await makeWorld();
    const id = await world.createActive();
    const people = Object.fromEntries((await now(id)).people.map((p) => [p.name.split(" ")[0], p]));
    expect(people.Maa).toMatchObject({ tier: "close_friend", tierLabel: "Close Friend", roleLabel: "Family" });
    expect(people.Tanvi).toMatchObject({ tier: "close_friend", roleLabel: "Friend" });
    expect(people.Raghav).toMatchObject({ tier: "acquaintance", roleLabel: "Colleague · Kaveri Design Studio" });
    expect(people.Vikram).toMatchObject({ tier: "tense", roleLabel: "Rival · Kaveri Design Studio" });
    expect(people.Vikram!.status).toContain("frosty with Vikram");
    expect(people.Kiran!.tier).toBe("acquaintance");
    // Nobody starts as a Confidant: that has to be earned.
    expect((await now(id)).people.some((p) => p.tier === "confidant")).toBe(false);
  });

  it("logs a milestone and flags the ripple when a choice carries a bond into a new tier", async () => {
    world = await makeWorld(moving("Tanvi", 3)); // 18 -> 21
    const id = await world.createActive();
    world.advance(1.5 * MIN);
    const decision = (await now(id)).pendingDecisions[0]!;
    const res = await world.post(`/decisions/${decision.id}/choose`, { optionId: decision.options[0]!.id });
    expect(res.status).toBe(200);
    expect(res.body.ripple.people).toEqual([{ name: "Tanvi", delta: 3, tier: "Confidant" }]);

    const after = await now(id);
    expect(after.people.find((p) => p.name.startsWith("Tanvi"))).toMatchObject({ tier: "confidant", affinity: 21 });
    const entry = (await timeline(id)).find((e) => e.title === "Tanvi is a Confidant now");
    expect(entry).toMatchObject({ kind: "notable", importance: 3 });
    expect(entry!.narrative).toContain("calls first");
  });

  it("logs the fall too, and a nudge never moves a bond", async () => {
    world = await makeWorld(moving("Vikram", -12)); // -4 -> -16
    const id = await world.createActive();
    world.advance(1.5 * MIN);
    const before = await now(id);
    await world.post(`/characters/${id}/nudges`, { need: "social" });
    expect((await now(id)).people.map((p) => p.affinity)).toEqual(before.people.map((p) => p.affinity));

    const decision = before.pendingDecisions[0]!;
    const res = await world.post(`/decisions/${decision.id}/choose`, { optionId: decision.options[0]!.id });
    expect(res.body.ripple.people[0]).toMatchObject({ name: "Vikram", delta: -12, tier: "Estranged" });
    expect((await timeline(id)).some((e) => e.title === "Vikram and Maya are Estranged")).toBe(true);
  });

  it("tells the player about a tier change that happened while they were away", async () => {
    world = await makeWorld();
    const id = await world.createActive();
    await now(id);
    // Tanvi is one good turn from Confidant; the ghat-road decision, left alone, gives her +6.
    const tanvi = (await now(id)).people.find((p) => p.name.startsWith("Tanvi"))!;
    await world.db.query("UPDATE npcs SET affinity = 19 WHERE id = $1", [tanvi.id]);
    let crossed = false;
    for (let day = 0; day < 9 && !crossed; day++) {
      world.advance(24 * MIN);
      const state = await now(id);
      crossed = state.people.find((p) => p.id === tanvi.id)!.tier === "confidant";
      if (crossed) {
        expect((await timeline(id)).some((e) => e.title === "Tanvi is a Confidant now")).toBe(true);
        const notes = await world.db.query("SELECT title FROM notification_events WHERE character_id = $1 AND kind = 'major_event'", [id]);
        expect(notes.map((n) => n.title)).toContain("Tanvi is a Confidant now");
      }
    }
    expect(crossed).toBe(true);
  });

  it("lets time ease a strained bond, a point a month, as far as civil", async () => {
    world = await makeWorld();
    const id = await world.createActive({ traits: { temperament: 3, ambition: 4, sociability: 2, riskTolerance: 1, healthHabits: 3, values: ["family"], interests: ["climbing"], background: "x" } });
    const vikram = (await now(id)).people.find((p) => p.name.startsWith("Vikram"))!;
    await world.db.query("UPDATE npcs SET affinity = -5 WHERE id = $1", [vikram.id]);
    world.advance(30 * 24 * MIN + MIN); // one payday
    const eased = (await now(id)).people.find((p) => p.id === vikram.id)!;
    expect(eased.affinity).toBeGreaterThanOrEqual(-4);
    expect(eased.affinity).toBeLessThanOrEqual(-3);
  });
});

describe("the Confidant's loan", () => {
  const family = { id: "n1", name: "Maa" };
  const friend = { id: "n2", name: "Tanvi Deshpande" };

  it("replaces the advance from work with the friend's offer", () => {
    const plain = loanDecision("Asha", -500, "IN", family, 600);
    expect(plain.options.map((o) => o.label)).toEqual(["Take the loan from home", "Ask work for an advance", "Tough it out alone"]);
    expect(confidantIn(plain.options)).toBeNull();

    const offered = loanDecision("Asha", -500, "IN", family, 600, friend);
    expect(offered.options[1]!.label).toBe("Accept Tanvi's interest-free loan");
    expect(offered.prompt).toContain("Tanvi has heard too");
    expect(isLoanDecision(offered.options)).toBe(true);
    expect(confidantIn(offered.options)).toBe("Tanvi");

    const taken = loanOutcome("b", "Asha", "IN", family, friend);
    expect(taken.statDeltas).toMatchObject({ money: 15000, mood: 4 });
    expect(taken.npcAffinityDeltas).toEqual([{ npcId: "n2", delta: 2 }]);
    // The keyless provider finds the friend from the option's wording.
    const resolved = resolveDecision({
      name: "Asha",
      state: { needs: { energy: 50 }, money: -500 },
      npcs: [{ id: "n1", name: "Maa", role: "family" }, { id: "n2", name: "Tanvi Deshpande", role: "friend" }],
      decision: offered,
      chosenOptionId: "b",
      locale: localeContext("IN"),
    });
    expect(resolved.statDeltas.money).toBe(15000);
    expect(resolved.narrative).toContain("Tanvi did not ask");
  });

  it("is offered in the debt crossroads only when there is a Confidant", async () => {
    world = await makeWorld();
    const id = await world.createActive();
    const start = await now(id);
    const tanvi = start.people.find((p) => p.name.startsWith("Tanvi"))!;
    await world.db.query("UPDATE npcs SET affinity = 24 WHERE id = $1", [tanvi.id]);
    await world.post(`/dev/characters/${id}/money`, { money: -800 });
    world.advance(2 * 24 * MIN + 2 * MIN);
    const third = await now(id);
    const loan = third.pendingDecisions.find((d) => isLoanDecision(d.options))!;
    expect(loan.options[1]!.label).toBe("Accept Tanvi's interest-free loan");
    const res = await world.post(`/decisions/${loan.id}/choose`, { optionId: "b" });
    expect(res.body.consequence.statDeltas.money).toBe(15000);
    expect(res.body.ripple.people).toEqual([{ name: "Tanvi", delta: 2 }]);
  });
});

describe("want and fear", () => {
  const people: Person[] = [
    { id: "t", name: "Tanvi Deshpande", role: "friend", affinity: 18 },
    { id: "r", name: "Raghav Iyer", role: "colleague", affinity: 5 },
    { id: "v", name: "Vikram Malhotra", role: "rival", affinity: -4 },
  ];
  const ctx = (over: Partial<AimContext> = {}): AimContext => ({ characterId: "c1", locale: "IN", money: 30000, people, dayEnds: [], ...over });
  const day = (d: number, minEnergy: number, money: number) => ({ day: d, minEnergy, money });

  it("starts with saving for something and a fear of debt", () => {
    const aims = firstAims(ctx());
    expect(aims.want).toMatchObject({ kind: "save", text: "Save ₹40,000", target: 40000 });
    expect(aims.fear).toMatchObject({ kind: "debt", text: "Fall into debt" });
    expect(firstAims(ctx({ locale: "GLOBAL", money: 1200 })).want.text).toBe("Save $1,600");
    // Checking with nothing happened changes nothing.
    expect(evaluateAims(aims, ctx())).toMatchObject({ outcomes: [], changed: false });
  });

  it("fulfils a want, then rolls a different kind", () => {
    const first = firstAims(ctx());
    const saved = evaluateAims(first, ctx({ money: 41000 }));
    expect(saved.outcomes).toEqual([{ type: "want", text: "Save ₹40,000" }]);
    expect(saved.aims.wantsDone).toBe(1);
    expect(saved.aims.want.kind).toBe("bond");
    expect(saved.aims.want.text).toMatch(/^Reach (Tense|Acquaintance|Close Friend|Confidant) with (Tanvi|Raghav|Vikram)$/);

    // Reaching the tier fulfils it, and the next is the energy one.
    const target = saved.aims.want;
    const closer = people.map((p) => (p.id === target.npcId ? { ...p, affinity: 40 } : p));
    const bonded = evaluateAims(saved.aims, ctx({ money: 41000, people: closer }));
    expect(bonded.outcomes[0]).toMatchObject({ type: "want" });
    expect(bonded.aims.want).toMatchObject({ kind: "energy", text: "Keep Energy above 30 for 3 days" });

    // Three good days in a row, counted across separate checks.
    const one = evaluateAims(bonded.aims, ctx({ dayEnds: [day(1, 45, 30000), day(2, 50, 30000)] }));
    expect(one.outcomes).toEqual([]);
    expect(one.aims.want.streak).toBe(2);
    const broken = evaluateAims(one.aims, ctx({ dayEnds: [day(3, 12, 30000)] }));
    expect(broken.aims.want.streak).toBe(0);
    const done = evaluateAims(one.aims, ctx({ dayEnds: [day(3, 44, 30000)] }));
    expect(done.outcomes).toEqual([{ type: "want", text: "Keep Energy above 30 for 3 days" }]);
    expect(done.aims.wantsDone).toBe(3);
  });

  it("makes a fear come true, mildly, and rolls another", () => {
    const first = firstAims(ctx());
    const broke = evaluateAims(first, ctx({ money: -200 }));
    expect(broke.outcomes).toContainEqual({ type: "fear", text: "Fall into debt" });
    expect(broke.aims.fear.kind).toBe("bond_drop");
    expect(broke.aims.fear.text).toMatch(/^Become (Estranged|Tense|Acquaintance) with (Tanvi|Raghav)$/);

    const feared = broke.aims.fear;
    const fallen = people.map((p) => (p.id === feared.npcId ? { ...p, affinity: -20 } : p));
    const lost = evaluateAims(broke.aims, ctx({ people: fallen }));
    expect(lost.outcomes).toContainEqual({ type: "fear", text: feared.text });
    expect(lost.aims.fear).toMatchObject({ kind: "exhausted", text: "Hit Exhausted twice in a week" });

    // Twice inside seven days counts; twice a fortnight apart does not.
    const apart = evaluateAims(lost.aims, ctx({ people: fallen, dayEnds: [day(1, 10, 30000), day(5, 60, 30000), day(15, 10, 30000)] }));
    expect(apart.outcomes.filter((o) => o.type === "fear")).toEqual([]);
    const close = evaluateAims(lost.aims, ctx({ people: fallen, dayEnds: [day(1, 10, 30000), day(4, 15, 30000)] }));
    expect(close.outcomes).toContainEqual({ type: "fear", text: "Hit Exhausted twice in a week" });
  });

  it("shows the want and the fear, pays out an Inspired burst, and writes the highlight", async () => {
    world = await makeWorld();
    const id = await world.createActive();
    const start = await now(id);
    expect(start.want).toEqual({ text: "Save ₹40,000" });
    expect(start.fear).toEqual({ text: "Fall into debt" });
    const stored = (await world.db.query("SELECT aims FROM sim_states WHERE character_id = $1", [id]))[0]!.aims as Aims;
    expect(stored.want.target).toBe(40000);

    await world.post(`/dev/characters/${id}/money`, { money: 41000 });
    world.advance(1 * MIN);
    const got = await now(id);
    expect(got.want!.text).not.toBe("Save ₹40,000");
    expect(got.effects.some((e) => e.kind === "inspired")).toBe(true);
    expect(got.needs.mood).toBeGreaterThan(start.needs.mood + 5);
    const entry = (await timeline(id)).find((e) => e.title === "Got there: Save ₹40,000");
    expect(entry).toMatchObject({ kind: "notable", importance: 3 });
    const notes = await world.db.query("SELECT title FROM notification_events WHERE character_id = $1 AND kind = 'major_event'", [id]);
    expect(notes.map((n) => n.title)).toContain("Got there: Save ₹40,000");
  });

  it("knocks them back a little when the fear comes true", async () => {
    world = await makeWorld();
    const id = await world.createActive();
    const start = await now(id);
    await world.post(`/dev/characters/${id}/money`, { money: -100 });
    world.advance(1 * MIN);
    const after = await now(id);
    expect(after.fear!.text).not.toBe("Fall into debt");
    expect(after.needs.mood).toBeLessThan(start.needs.mood);
    expect(after.needs.mood).toBeGreaterThan(start.needs.mood - 20); // a slump, not a collapse
    expect((await timeline(id)).some((e) => e.title === "It happened: Fall into debt")).toBe(true);
    expect(after.status).toBe("active");
  });
});

void SIM_MINUTES_PER_DAY;
void bondTierIndex;
