import { afterEach, describe, expect, it } from "vitest";
import {
  AI_CONTRACTS,
  NowResponseSchema,
  PROFESSIONS,
  PROFESSION_INFO,
  localeContext,
  professionContext,
  professionMoney,
} from "@sim/shared";
import { STORY_PACKS, dayPlan, lifeStory, resolveDecision } from "../src/llm/demoLifeStory";
import { findUnsafeText } from "../src/llm/safety";
import { characterBody, makeWorld, type World } from "./helpers";

let world: World | undefined;
afterEach(async () => {
  await world?.close();
  world = undefined;
});

const traits = characterBody.traits;
const state = { needs: { energy: 80, hunger: 70, mood: 70, health: 85, social: 50 }, money: 1200 };

describe("starter professions", () => {
  it("gives each one its own starting age and balance, scaled to the country", () => {
    expect(PROFESSION_INFO.student.startAgeYears).toBe(19);
    expect(professionMoney("student", "IN").startingMoney).toBe(8000);
    expect(professionMoney("doctor", "IN").startingMoney).toBe(45000);
    expect(professionMoney("designer", "GLOBAL").startingMoney).toBe(1200);
    for (const key of PROFESSIONS.filter((p) => p !== "student")) {
      const { startAgeYears } = PROFESSION_INFO[key];
      expect(startAgeYears).toBeGreaterThanOrEqual(22);
      expect(startAgeYears).toBeLessThanOrEqual(25);
      const money = professionMoney(key, "IN").startingMoney;
      expect(money).toBeGreaterThanOrEqual(25000);
      expect(money).toBeLessThanOrEqual(45000);
    }
    expect(professionContext("doctor").promptHook).toContain("hospital");
    expect(professionContext("nonsense").key).toBe("designer");
  });

  for (const code of Object.keys(STORY_PACKS)) {
    it(`${code}: every profession has its own workplace and a complete, safe early life`, () => {
      const locale = localeContext(code);
      const employers = new Set<string>();

      for (const key of PROFESSIONS) {
        const profession = professionContext(key);
        const age = PROFESSION_INFO[key].startAgeYears;
        const story = AI_CONTRACTS.GenerateLifeStory.output.parse(lifeStory({ name: "Asha", startAgeYears: age, traits, locale, profession }));
        employers.add(story.facts.employer);
        expect(story.initialState.money).toBe(professionMoney(key, code).startingMoney);
        expect(story.npcs).toHaveLength(code === "IN" ? 5 : STORY_PACKS[code]!.npcs.early.length);
        expect(findUnsafeText(story)).toBeNull();
        const npcs = story.npcs.map((n, i) => ({ id: `n${i}`, ...n }));

        // A re-roll keeps the profession and the workplace but is a different post.
        const again = lifeStory({ name: "Asha", startAgeYears: age, traits, locale, profession, variant: 1 });
        expect(again.facts.employer).toBe(story.facts.employer);
        expect(again.facts.occupation).not.toBe(story.facts.occupation);

        const prompts = new Set<string>();
        const captions = new Set<string>();
        let highRisk = 0;
        for (let simDay = 0; simDay < 8; simDay++) {
          const plan = AI_CONTRACTS.GenerateDayPlan.output.parse(dayPlan({ name: "Asha", facts: story.facts, ageYears: age, simDay, npcs, locale, profession }));
          expect(findUnsafeText(plan)).toBeNull();
          expect(plan.blocks[0]!.activityType).toBe("sleep");
          const last = plan.blocks.at(-1)!;
          expect(last.activityType).toBe("sleep");
          for (const block of plan.blocks) if (block.activityType === "work" || block.activityType === "study") captions.add(block.note);
          for (const decision of plan.decisions) {
            prompts.add(decision.prompt);
            expect(decision.line!.length).toBeLessThanOrEqual(90);
            if (decision.presenter.kind === "npc") expect(npcs.map((n) => n.id)).toContain(decision.presenter.npcId);
            expect(decision.options.find((o) => o.id === decision.defaultOptionId)!.risk).not.toBe("high");
            for (const option of decision.options) {
              if (option.risk === "high") highRisk++;
              const consequence = AI_CONTRACTS.ResolveDecision.output.parse(
                resolveDecision({ name: "Asha", state, npcs, decision, chosenOptionId: option.id, locale }),
              );
              expect(consequence.narrative).not.toContain("life rearranged itself");
              if (option.risk !== "high") expect(consequence.fatal).toBe(false);
              expect(findUnsafeText(consequence)).toBeNull();
            }
          }
        }
        expect(captions.size).toBeGreaterThan(0);
        expect(highRisk).toBeGreaterThan(0);
        // India tells each profession in full: its own days and three or four dilemmas of its own.
        if (code === "IN" && key !== "designer") {
          const career = STORY_PACKS.IN!.careers![key]!;
          expect(career.days!.length).toBeGreaterThanOrEqual(2);
          expect(career.crossroads!.length).toBeGreaterThanOrEqual(3);
          expect(prompts.size).toBe(career.crossroads!.length);
          const designer = dayPlan({ name: "Asha", facts: lifeStory({ name: "Asha", startAgeYears: 22, traits, locale }).facts, ageYears: 22, simDay: 0, npcs: [], locale });
          for (const d of designer.decisions) expect(prompts).not.toContain(d.prompt);
        }
      }
      expect(employers.size).toBe(PROFESSIONS.length);
    });
  }

  it("keeps the profession's own job titles into mid-life, on the pack's shared arc", () => {
    const locale = localeContext("IN");
    const profession = professionContext("doctor");
    const story = lifeStory({ name: "Asha", startAgeYears: 40, traits, locale, profession });
    expect(story.facts.occupation).toBe(STORY_PACKS.IN!.careers!.doctor!.track.jobs.mid);
    expect(story.initialState.money).toBe(STORY_PACKS.IN!.startingMoney.mid);
    const plan = dayPlan({ name: "Asha", facts: story.facts, ageYears: 40, simDay: 0, npcs: [], locale, profession });
    expect(AI_CONTRACTS.GenerateDayPlan.output.parse(plan).blocks.length).toBeGreaterThan(5);
  });

  it("starts a student at 19 with a small allowance, and defaults to the designer", async () => {
    world = await makeWorld();
    const student = (await world.post("/characters", { ...characterBody, profession: "student" })).body;
    expect(student.character.profession).toBe("student");
    expect(student.character.startAgeYears).toBe(19);
    expect(student.lifeStory.backstory).toContain("Maya is 19");
    await world.post(`/characters/${student.character.id}/confirm`);
    const now = NowResponseSchema.parse((await world.get(`/characters/${student.character.id}/now`)).body);
    expect(now.profession).toBe("student");
    expect(now.ageYears).toBe(19);
    expect(now.money).toBe(8000);
    await world.close();

    world = await makeWorld();
    const plain = (await world.post("/characters", characterBody)).body;
    expect(plain.character.profession).toBe("designer");
    expect(plain.character.startAgeYears).toBe(22);
    expect((await world.post("/characters", { ...characterBody, profession: "astronaut" })).status).toBe(400);
  });

  it("starts the fresh demo preset at the profession's age, and keeps later presets as they were", async () => {
    world = await makeWorld();
    const doctor = (await world.post("/dev/demo-preset", { preset: "fresh", profession: "doctor" })).body;
    expect(doctor.character.profession).toBe("doctor");
    expect(doctor.character.startAgeYears).toBe(25);
    const now = NowResponseSchema.parse((await world.get(`/characters/${doctor.character.id}/now`)).body);
    expect(now.money).toBe(45000);
    expect(now.currentActivity).not.toBeNull();

    // Each profession's ready-made life is a different person.
    // (Three here, the doctor above, a man and a late life below: the test gateway allows six life stories a day.)
    const people = new Map<string, string>([[doctor.character.name, doctor.character.gender]]);
    for (const profession of ["designer", "teacher", "student"]) {
      const res = await world.post("/dev/demo-preset", { preset: "fresh", profession });
      if (!res.body.character) throw new Error(profession + ": " + JSON.stringify(res.body));
      const made = res.body.character;
      people.set(made.name, made.gender);
    }
    expect(people.size).toBe(4);
    expect([...people.values()].every((g) => g === "Female")).toBe(true);
    // The same profession as a man is someone else again.
    const man = (await world.post("/dev/demo-preset", { preset: "fresh", profession: "doctor", gender: "male" })).body.character;
    expect(man.gender).toBe("Male");
    expect(man.name).not.toBe(doctor.character.name);
    expect(man.avatar.hair).toBe("short");
    expect((await world.post("/dev/demo-preset", { preset: "fresh", gender: "robot" })).status).toBe(400);

    const late = (await world.post("/dev/demo-preset", { preset: "late", profession: "teacher" })).body;
    expect(late.character.startAgeYears).toBe(60);
    expect(late.character.profession).toBe("teacher");
  });
});
