import { describe, expect, it } from "vitest";
import {
  CauseOfDeathSchema,
  CharacterSchema,
  CreateCharacterRequestSchema,
  DayBlocksSchema,
  DecisionSchema,
  GenerateDayPlanOutputSchema,
} from "../src";

const block = (startMin: number, endMin: number, sceneKey = "home_bedroom_sleep") => ({
  startMin,
  endMin,
  activityType: "sleep",
  location: "home",
  sceneKey,
});

const decision = (id: string) => ({
  atMin: 600,
  expiresAfterMin: 360,
  prompt: `Decision ${id}?`,
  options: [
    { id: "a", label: "Yes", risk: "low", hint: "" },
    { id: "b", label: "No", risk: "high", hint: "" },
  ],
  defaultOptionId: "a",
});

const validPlan = () => ({
  blocks: [block(0, 420), block(420, 1440, "office_desk_work")],
  notableEvents: [],
  decisions: [decision("1"), decision("2")],
});

describe("day plan schema", () => {
  it("accepts a valid plan and applies defaults", () => {
    const plan = GenerateDayPlanOutputSchema.parse(validPlan());
    expect(plan.blocks[0]?.withNpcIds).toEqual([]);
  });

  it("rejects a gap between blocks", () => {
    const plan = validPlan();
    plan.blocks = [block(0, 420), block(480, 1440)];
    expect(GenerateDayPlanOutputSchema.safeParse(plan).success).toBe(false);
  });

  it("rejects a plan that does not reach the end of the day", () => {
    expect(DayBlocksSchema.safeParse([block(0, 420), block(420, 1400)]).success).toBe(false);
  });

  it("rejects overlapping blocks", () => {
    expect(DayBlocksSchema.safeParse([block(0, 500), block(420, 1440)]).success).toBe(false);
  });

  it("rejects an unknown sceneKey", () => {
    const plan = validPlan();
    plan.blocks = [block(0, 420), block(420, 1440, "moon_base_party")];
    expect(GenerateDayPlanOutputSchema.safeParse(plan).success).toBe(false);
  });

  it("takes one crossroads a day, two at most", () => {
    const plan = validPlan();
    plan.decisions = [decision("1")];
    expect(GenerateDayPlanOutputSchema.safeParse(plan).success).toBe(true);
    plan.decisions = [];
    expect(GenerateDayPlanOutputSchema.safeParse(plan).success).toBe(false);
    plan.decisions = [decision("1"), decision("2"), decision("3")];
    expect(GenerateDayPlanOutputSchema.safeParse(plan).success).toBe(false);
  });

  it("rejects a default option that is not offered", () => {
    const plan = validPlan();
    plan.decisions[0]!.defaultOptionId = "z";
    expect(GenerateDayPlanOutputSchema.safeParse(plan).success).toBe(false);
  });
});

describe("character schema", () => {
  const id = "3f0a1c8e-5b7d-4c2a-9e1f-0a2b3c4d5e6f";
  const character = {
    id,
    userId: id,
    parentCharacterId: null,
    name: "Maya",
    gender: "female",
    startAgeYears: 22,
    traits: {
      temperament: 3,
      ambition: 4,
      sociability: 2,
      riskTolerance: 5,
      healthHabits: 3,
      values: ["family"],
      interests: ["climbing"],
      background: "Grew up in a small coastal town.",
    },
    avatar: { body: "a", skin: "b", hair: "c", hairColor: "d", outfit: "e", accessory: null },
    portraitUrl: null,
    status: "deceased",
    simStartedAt: "2026-01-01T00:00:00.000Z",
    totalPausedMs: 0,
    pausedAt: null,
    rerollsUsed: 0,
    diedAtSimMinutes: 50000,
    causeOfDeath: { category: "accident", description: "A climbing fall." },
    endingSummary: null,
  };

  it("accepts a deceased character with a cause of death", () => {
    expect(CharacterSchema.safeParse(character).success).toBe(true);
  });

  it("rejects an unknown status", () => {
    expect(CharacterSchema.safeParse({ ...character, status: "zombie" }).success).toBe(false);
  });

  it("only allows the approved cause-of-death categories", () => {
    expect(CauseOfDeathSchema.safeParse({ category: "self_harm", description: "x" }).success).toBe(
      false,
    );
  });

  it("defaults the profession on create and leaves the starting age to it", () => {
    const req = CreateCharacterRequestSchema.parse({
      name: "Maya",
      gender: "female",
      traits: character.traits,
      avatar: character.avatar,
    });
    expect(req.profession).toBe("designer");
    expect(req.startAgeYears).toBeUndefined();
    expect(req.locale).toBe("IN");
  });

  it("rejects out-of-range traits", () => {
    const traits = { ...character.traits, ambition: 9 };
    expect(CreateCharacterRequestSchema.safeParse({ ...character, traits }).success).toBe(false);
  });
});

describe("decision schema", () => {
  it("rejects a single-option decision", () => {
    const id = "3f0a1c8e-5b7d-4c2a-9e1f-0a2b3c4d5e6f";
    const result = DecisionSchema.safeParse({
      id,
      characterId: id,
      simDay: 0,
      prompt: "Go?",
      options: [{ id: "a", label: "Yes", risk: "low", hint: "" }],
      defaultOptionId: "a",
      createdAtSimMinutes: 0,
      expiresAtSimMinutes: 360,
      status: "pending",
      chosenOptionId: null,
      consequence: null,
    });
    expect(result.success).toBe(false);
  });
});
