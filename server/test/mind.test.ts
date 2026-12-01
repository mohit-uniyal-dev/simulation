import { afterEach, describe, expect, it } from "vitest";
import { KEEPSAKE_SLOTS, NowResponseSchema, ObituaryResponseSchema, SIM_MINUTES_PER_DAY, TRAITS, TRAIT_SLOTS, isLateHour, type Keepsake, type PlanBlock } from "@sim/shared";
import { advance, type EngineState } from "../src/engine/engine";
import { answerOffer, behaviourOf, emptyMind, keepsakesDue, noteBehaviour, type KeepsakeContext } from "../src/sim/mind";
import { MIN, makeWorld, mockWith, type World } from "./helpers";

let world: World | undefined;
afterEach(async () => {
  await world?.close();
  world = undefined;
});

const now = async (id: string) => NowResponseSchema.parse((await world!.get(`/characters/${id}/now`)).body);
const titles = async (id: string) => ((await world!.get(`/characters/${id}/timeline?limit=100`)).body.events as { title: string }[]).map((e) => e.title);
const DAY = SIM_MINUTES_PER_DAY;

describe("keepsakes", () => {
  const people = [
    { id: "t", name: "Tanvi Deshpande", role: "friend", affinity: 18 },
    { id: "m", name: "Maa", role: "family", affinity: 19 },
    { id: "r", name: "Raghav Iyer", role: "colleague", affinity: 5 },
  ];
  const ctx = (over: Partial<KeepsakeContext> = {}): KeepsakeContext => ({
    locale: "IN",
    characterName: "Asha",
    simDay: 3,
    ageYears: 22,
    startAgeYears: 22,
    money: 30000,
    employer: "Kaveri Design Studio",
    people,
    wantsDone: 0,
    debtSeen: false,
    ...over,
  });

  it("gives nothing to a life that has not earned anything yet", () => {
    expect(keepsakesDue([], ctx())).toEqual([]);
  });

  it("awards each keepsake for its own milestone, once", () => {
    const close = people.map((p) => (p.id === "r" ? p : { ...p, affinity: 22 }));
    const bonds = keepsakesDue([], ctx({ people: close }));
    expect(bonds.map((k) => [k.kind, k.name])).toEqual([
      ["photo", "A framed photo with Tanvi"],
      ["planter", "A brass planter from Maa"],
    ]);
    expect(bonds[0]).toMatchObject({ key: "photo:t", day: 3, from: "Tanvi became a Confidant" });

    expect(keepsakesDue([], ctx({ money: 100000 }))[0]).toMatchObject({ kind: "lamp", from: "Savings passed ₹1,00,000" });
    expect(keepsakesDue([], ctx({ money: 99999 }))).toEqual([]);
    expect(keepsakesDue([], ctx({ locale: "GLOBAL", money: 4000 }))[0]!.from).toBe("Savings passed $4,000");
    expect(keepsakesDue([], ctx({ simDay: 25 }))[0]).toMatchObject({ kind: "trophy", name: "An award from Kaveri Design Studio", from: "A first full year in the job" });
    expect(keepsakesDue([], ctx({ startAgeYears: 40, ageYears: 40, simDay: 0 }))[0]!.from).toBe("Years of good work");
    expect(keepsakesDue([], ctx({ debtSeen: true, money: 5000 }))[0]).toMatchObject({ kind: "coin_jar", from: "Came back from being in debt" });
    expect(keepsakesDue([], ctx({ debtSeen: true, money: 500 }))).toEqual([]); // not back yet
    expect(keepsakesDue([], ctx({ wantsDone: 3 }))[0]).toMatchObject({ kind: "journals", from: "3 wants fulfilled" });

    // Already in the room: not given again.
    const have = keepsakesDue([], ctx({ people: close, money: 100000 }));
    expect(keepsakesDue(have, ctx({ people: close, money: 250000 }))).toEqual([]);
    // A second Confidant gets a photo of their own.
    const both = people.map((p) => ({ ...p, affinity: 25 }));
    expect(keepsakesDue(have, ctx({ people: both })).map((k) => k.name)).toEqual(["A framed photo with Raghav"]);
  });

  it("puts a keepsake in the room, the diary and the catch-up when it is earned", async () => {
    world = await makeWorld();
    const id = await world.createActive();
    expect((await now(id)).keepsakes).toEqual([]);
    await world.post(`/dev/characters/${id}/money`, { money: 120000 });
    world.advance(1 * MIN);
    const after = await now(id);
    expect(after.keepsakes).toHaveLength(1);
    expect(after.keepsakes[0]).toMatchObject({ key: "lamp", kind: "lamp", name: "A proper reading lamp", day: 0, from: "Savings passed ₹1,00,000" });
    expect(await titles(id)).toContain("A keepsake: A proper reading lamp");
    const notes = await world.db.query("SELECT title FROM notification_events WHERE character_id = $1", [id]);
    expect(notes.map((n) => n.title)).toContain("A keepsake: A proper reading lamp");
    // Still one after more time passes.
    world.advance(5 * MIN);
    expect((await now(id)).keepsakes).toHaveLength(1);
  });

  it("gives a mid-life start its award straight away, and a photo when a friend becomes a Confidant", async () => {
    world = await makeWorld();
    const made = (await world.post("/dev/demo-preset", { preset: "midlife" })).body.character;
    world.advance(1 * MIN);
    const state = await now(made.id);
    const kinds = state.keepsakes.map((k) => k.kind);
    expect(kinds).toContain("trophy");
    expect(kinds).toContain("lamp"); // starts with ₹2,40,000
    // Tanvi and Maa are Confidants by mid-life.
    expect(state.keepsakes.find((k) => k.kind === "photo")!.name).toBe("A framed photo with Tanvi");
    expect(kinds).toContain("planter");
    expect(state.keepsakes.length).toBeLessThanOrEqual(KEEPSAKE_SLOTS);
  });

  it("lists what was kept in the obituary", async () => {
    world = await makeWorld(
      mockWith("ResolveDecision", () => ({ narrative: "It went wrong on the wet road, and that was the end of it.", statDeltas: {}, npcAffinityDeltas: [], factChanges: {}, healthRiskDelta: 0, fatal: true })),
    );
    const id = await world.createActive();
    await world.post(`/dev/characters/${id}/money`, { money: 150000 });
    let risky: any;
    for (let day = 0; day < 9 && !risky; day++) {
      world.advance(day === 0 ? 11.6 * MIN : 24 * MIN);
      risky = (await now(id)).pendingDecisions.find((d) => d.options.some((o) => o.risk === "high"));
    }
    await world.post(`/decisions/${risky.id}/choose`, { optionId: risky.options.find((o: any) => o.risk === "high").id });
    const obituary = ObituaryResponseSchema.parse((await world.get(`/characters/${id}/obituary`)).body);
    expect(obituary.keepsakes.map((k) => k.kind)).toContain("lamp");
    expect(obituary.traits).toEqual([]);
  });
});

describe("traits", () => {
  it("counts behaviour and offers a trait on the third time", () => {
    let mind = emptyMind();
    for (let i = 0; i < 2; i++) {
      const step = noteBehaviour(mind, { late: 1 });
      expect(step.offered).toEqual([]);
      mind = step.mind;
    }
    const third = noteBehaviour(mind, { late: 1 });
    expect(third.offered).toEqual(["night_owl"]);
    expect(third.mind.offers).toEqual(["night_owl"]);
    // Offered once, not again every time after.
    expect(noteBehaviour(third.mind, { late: 4 }).offered).toEqual([]);
  });

  it("reads a decision for what it says about them", () => {
    expect(behaviourOf({ statDeltas: { money: 9500, energy: -18 }, npcAffinityDeltas: [{ delta: -4 }] })).toEqual({ hustle: 1, people: 0, pushed: 1 });
    expect(behaviourOf({ statDeltas: { mood: 3 } as never, npcAffinityDeltas: [{ delta: 6 }, { delta: -1 }] })).toEqual({ hustle: 0, people: 1, pushed: 0 });
    expect([1320, 0, 299].every(isLateHour)).toBe(true);
    expect([300, 720, 1319].some(isLateHour)).toBe(false);
  });

  it("keeps an accepted trait, forgets a declined one, and holds three at most", () => {
    const offered = noteBehaviour(emptyMind(), { late: 3, people: 3 }).mind;
    expect(offered.offers).toEqual(["night_owl", "people_first"]);
    const kept = answerOffer(offered, "night_owl", true, 12)!;
    expect(kept.traits).toEqual([{ key: "night_owl", name: "Night Owl", day: 12 }]);
    const declined = answerOffer(kept, "people_first", false, 12)!;
    expect(declined.offers).toEqual([]);
    expect(declined.declined).toEqual(["people_first"]);
    // Declined for good: more of the same behaviour does not bring it back.
    expect(noteBehaviour(declined, { people: 5 }).offered).toEqual([]);
    expect(answerOffer(declined, "workaholic", true, 12)).toBeNull(); // never offered

    // Four patterns, three slots.
    const all = noteBehaviour(emptyMind(), { late: 3, hustle: 3, people: 3, pushed: 3 });
    expect(all.offered).toHaveLength(TRAIT_SLOTS);
    let full = all.mind;
    for (const key of all.offered) full = answerOffer(full, key, true, 1)!;
    expect(full.traits).toHaveLength(3);
    expect(noteBehaviour(full, { pushed: 9 }).offered).toEqual([]);
  });

  const block = (startMin: number, endMin: number, activityType: PlanBlock["activityType"], sceneKey: PlanBlock["sceneKey"]): PlanBlock => ({ startMin, endMin, activityType, sceneKey, location: "x", withNpcIds: [], note: "", thoughts: [] });
  const evening: PlanBlock[] = [
    block(0, 420, "sleep", "home_bedroom_sleep"),
    block(420, 480, "commute", "commute_transit"),
    block(480, 1020, "work", "office_desk_work"),
    block(1020, 1080, "eat", "restaurant_eat"),
    block(1080, 1200, "socialize", "cafe_social"),
    block(1200, 1440, "leisure", "home_living_leisure"),
  ];
  const fresh = (): EngineState => ({ lastAdvancedSimMinutes: 0, needs: { energy: 80, hunger: 70, mood: 50, health: 85, social: 45 }, money: 30000, healthRisk: 0, lowNeedsStreakDays: 0, currentActivity: null, effects: [] });
  const run = (traits: string[], target = DAY) =>
    advance({ characterId: "t", name: "Asha", startAgeYears: 22, riskTolerance: 1, state: fresh(), target, routine: evening, plans: new Map(), scheduled: [], locale: "IN", profession: "designer", traits });

  it("gives each trait exactly one effect", () => {
    const plain = run([]);
    // Night Owl: the evening costs less energy.
    expect(run(["night_owl"]).state.needs.energy).toBeGreaterThan(plain.state.needs.energy);
    expect(run(["night_owl"]).state.money).toBe(plain.state.money);
    // Frugal Hustler: the same day costs less.
    expect(run(["frugal_hustler"]).state.money).toBeGreaterThan(plain.state.money);
    expect(run(["frugal_hustler"]).state.needs).toEqual(plain.state.needs);
    // People First and Workaholic: mood, by different routes.
    expect(run(["people_first"]).state.needs.mood).toBeGreaterThan(plain.state.needs.mood);
    expect(run(["workaholic"]).state.needs.mood).toBeGreaterThan(plain.state.needs.mood);
    expect(run(["people_first"]).state.needs.energy).toBe(plain.state.needs.energy);
    // The same result however the day is split.
    const whole = run(["night_owl", "people_first"]);
    const half = run(["night_owl", "people_first"], 900);
    const rest = advance({ characterId: "t", name: "Asha", startAgeYears: 22, riskTolerance: 1, state: half.state, target: DAY, routine: evening, plans: new Map(), scheduled: [], locale: "IN", profession: "designer", traits: ["night_owl", "people_first"] });
    expect(rest.state.needs).toEqual(whole.state.needs);
    // This routine runs past midnight, and the engine says so.
    expect(plain.dayEnds[0]).toMatchObject({ lateNight: true });
  });

  it("offers a trait from the player's own choices, and keeps it when accepted", async () => {
    // Every decision here leaves someone closer.
    world = await makeWorld(
      mockWith("ResolveDecision", (input) => ({ narrative: "They chose the person over the plan, and it was noticed.", statDeltas: { mood: 2 }, npcAffinityDeltas: [{ npcId: input.npcs[0].id, delta: 1 }], factChanges: {}, healthRiskDelta: 0, fatal: false })),
    );
    const id = await world.createActive();
    expect((await now(id)).mind).toEqual({ slots: 3, traits: [], offers: [] });

    let chosen = 0;
    for (let day = 0; day < 8 && chosen < 3; day++) {
      world.advance(day === 0 ? 2 * MIN : 24 * MIN);
      for (const d of (await now(id)).pendingDecisions) {
        const res = await world.post(`/decisions/${d.id}/choose`, { optionId: d.options[0]!.id });
        if (res.status === 200) chosen++;
      }
    }
    expect(chosen).toBe(3);
    world.advance(1 * MIN);
    const offered = await now(id);
    expect(offered.mind.offers).toEqual([{ key: "people_first", name: "People First", earnedBy: TRAITS.people_first.earnedBy, effect: TRAITS.people_first.effect }]);
    expect(await titles(id)).toContain("A pattern: People First");

    expect((await world.post(`/characters/${id}/traits`, { key: "night_owl", accept: true })).status).toBe(400); // not on offer
    const res = await world.post(`/characters/${id}/traits`, { key: "people_first", accept: true });
    expect(res.status).toBe(200);
    const kept = await now(id);
    expect(kept.mind.offers).toEqual([]);
    expect(kept.mind.traits).toHaveLength(1);
    expect(kept.mind.traits[0]).toMatchObject({ key: "people_first", name: "People First", effect: "Time with people lifts mood half as much again." });
    expect((await world.post(`/characters/${id}/traits`, { key: "people_first", accept: true })).status).toBe(400); // already taken
  });

  it("lets the player say a trait does not fit, for good", async () => {
    world = await makeWorld();
    const id = await world.createActive();
    await now(id);
    const mind = noteBehaviour(emptyMind(), { pushed: 3 }).mind;
    await world.db.query("UPDATE sim_states SET mind = $2::jsonb WHERE character_id = $1", [id, JSON.stringify(mind)]);
    expect((await now(id)).mind.offers.map((o) => o.key)).toEqual(["workaholic"]);
    expect((await world.post(`/characters/${id}/traits`, { key: "workaholic", accept: false })).status).toBe(200);
    const after = await now(id);
    expect(after.mind).toEqual({ slots: 3, traits: [], offers: [] });
  });
});

void ({} as Keepsake);
