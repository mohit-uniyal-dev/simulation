import type { GenerateLifeStoryOutput } from "@sim/shared";
import type { LlmProvider, LlmRequest, LlmResponse } from "./provider";

/** Deterministic stand-in for the real model. Needs no key and costs nothing. */
export class MockProvider implements LlmProvider {
  readonly name = "mock";

  async complete(req: LlmRequest): Promise<LlmResponse> {
    switch (req.contract) {
      case "GenerateLifeStory":
        return { text: JSON.stringify(mockLifeStory(req.input as any)) };
      default:
        throw new Error(`MockProvider has no response for ${req.contract} yet.`);
    }
  }
}

function mockLifeStory(input: {
  name: string;
  startAgeYears: number;
  traits: { ambition: number; sociability: number; interests: string[]; background: string };
}): GenerateLifeStoryOutput {
  const { name, startAgeYears, traits } = input;
  const interest = traits.interests[0] ?? "reading";
  const ambitious = traits.ambition >= 4;
  const occupation = ambitious ? "Junior product designer" : "Bookshop assistant";
  const employer = ambitious ? "Northwind Studio" : "Paper Lantern Books";

  return {
    backstory:
      `${name} is ${startAgeYears} and has just settled into a small flat in Harbour City. ` +
      `${traits.background} Work as a ${occupation.toLowerCase()} at ${employer} pays the rent, ` +
      `but ${interest} is what ${name} thinks about on the commute home. ` +
      `An old friend, Priya, lives two streets away, and a careful manager, Mr. Okafor, ` +
      `is still deciding what to make of the newest hire. ` +
      `${name} wants this to be the year things start moving.`,
    facts: {
      occupation,
      employer,
      home: "A one-bedroom flat above a bakery",
      city: "Harbour City",
      routines: ["Morning coffee at the window", `Evening ${interest}`],
      goals: [ambitious ? "Earn a promotion within the year" : "Save enough for a long trip"],
      fears: ["Losing touch with old friends"],
    },
    chapter: "A fresh start in Harbour City",
    npcs: [
      { name: "Priya Nair", role: "friend", affinity: 60, summary: "Childhood friend who lives nearby." },
      { name: "Daniel Okafor", role: "colleague", affinity: 10, summary: "Careful, demanding manager." },
      { name: "Elena", role: "family", affinity: 70, summary: "Mother. Calls every weekend." },
    ],
    initialState: {
      needs: { energy: 80, hunger: 70, mood: 70, health: 85, social: traits.sociability * 15 },
      money: 1200,
    },
    routineTemplate: [
      { startMin: 0, endMin: 420, activityType: "sleep", location: "home", sceneKey: "home_bedroom_sleep", withNpcIds: [], note: "" },
      { startMin: 420, endMin: 450, activityType: "hygiene", location: "home", sceneKey: "home_bathroom_hygiene", withNpcIds: [], note: "" },
      { startMin: 450, endMin: 495, activityType: "eat", location: "home", sceneKey: "home_kitchen_eat", withNpcIds: [], note: "Breakfast" },
      { startMin: 495, endMin: 540, activityType: "commute", location: "city transit", sceneKey: "commute_transit", withNpcIds: [], note: "" },
      { startMin: 540, endMin: 780, activityType: "work", location: employer, sceneKey: "office_desk_work", withNpcIds: [], note: "" },
      { startMin: 780, endMin: 840, activityType: "eat", location: "corner restaurant", sceneKey: "restaurant_eat", withNpcIds: [], note: "Lunch" },
      { startMin: 840, endMin: 1050, activityType: "work", location: employer, sceneKey: "office_desk_work", withNpcIds: [], note: "" },
      { startMin: 1050, endMin: 1095, activityType: "commute", location: "city transit", sceneKey: "commute_transit", withNpcIds: [], note: "" },
      { startMin: 1095, endMin: 1155, activityType: "exercise", location: "gym", sceneKey: "gym_workout", withNpcIds: [], note: "" },
      { startMin: 1155, endMin: 1215, activityType: "eat", location: "home", sceneKey: "home_kitchen_eat", withNpcIds: [], note: "Dinner" },
      { startMin: 1215, endMin: 1350, activityType: "leisure", location: "home", sceneKey: "home_living_leisure", withNpcIds: [], note: interest },
      { startMin: 1350, endMin: 1440, activityType: "sleep", location: "home", sceneKey: "home_bedroom_sleep", withNpcIds: [], note: "" },
    ],
    portraitPrompt: `Warm illustrated portrait of ${name}, age ${startAgeYears}, soft lighting, friendly expression.`,
  };
}
