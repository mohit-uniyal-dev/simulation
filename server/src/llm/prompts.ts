import { ACTIVITY_TYPES, SCENE_KEYS, type AiContractName } from "@sim/shared";

const JSON_ONLY =
  "Reply with a single JSON object and nothing else: no prose, no markdown, no code fences.";

/** Task instructions per contract. The gateway appends the shared safety block. */
export const CONTRACT_INSTRUCTIONS: Partial<Record<AiContractName, string>> = {
  GenerateLifeStory: `You write the starting life story for a character in a life-simulation game.
The user message is JSON with the character's name, gender, startAgeYears and personality traits (scalar traits are 1-5). If it includes "legacyHook", the character is the descendant of a previous character and the story should connect to that hook.

Write a grounded, specific, contemporary life. Let the traits shape the job, home, relationships and habits without naming the trait scores.

${JSON_ONLY}

Shape:
{
  "backstory": string,            // 150-250 words, third person, present tense
  "facts": {
    "occupation": string, "employer": string, "home": string, "city": string,
    "routines": string[],         // 2-4 short habits
    "goals": string[],            // 1-3
    "fears": string[]             // 0-3
  },
  "chapter": string,              // title of the current life chapter
  "npcs": [                       // 3-6 people in the character's life
    { "name": string, "role": "family"|"partner"|"friend"|"colleague"|"rival"|"other",
      "affinity": integer -100..100, "summary": string }
  ],
  "initialState": {
    "needs": { "energy": 0-100, "hunger": 0-100, "mood": 0-100, "health": 0-100, "social": 0-100 },
    "money": integer
  },
  "routineTemplate": [            // a typical weekday
    { "startMin": integer, "endMin": integer, "activityType": string,
      "location": string, "sceneKey": string, "withNpcIds": [], "note": string }
  ],
  "portraitPrompt": string        // one sentence describing the character's appearance for an illustrator
}

Rules for routineTemplate:
- Minutes are counted from midnight. The first block starts at 0, the last ends at 1440, and each block starts exactly where the previous one ends.
- 8-14 blocks. "withNpcIds" is always an empty array.
- "activityType" must be one of: ${ACTIVITY_TYPES.join(", ")}.
- "sceneKey" must be one of: ${SCENE_KEYS.join(", ")}.
- For needs, higher is better (hunger 100 means well fed).`,
};
