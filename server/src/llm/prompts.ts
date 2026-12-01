import { ACTIVITY_TYPES, SCENE_KEYS, type AiContractName } from "@sim/shared";

const JSON_ONLY =
  "Reply with a single JSON object and nothing else: no prose, no markdown, no code fences.";

const BLOCK_RULES = `- Minutes are counted from midnight. The first block starts at 0, the last ends at 1440, and each block starts exactly where the previous one ends.
- 8-14 blocks.`;

/** Task instructions per contract. The gateway appends the shared safety block. */
export const CONTRACT_INSTRUCTIONS: Partial<Record<AiContractName, string>> = {
  GenerateLifeStory: `You write the starting life story for a character in a life-simulation game.
The user message is JSON with the character's name, gender, startAgeYears and personality traits (scalar traits are 1-5). If it includes "legacyHook", the character is the descendant of a previous character and the story should connect to that hook. If "variant" is above 0, the player rejected an earlier draft: write a clearly different life (different job, home and people) that still fits the traits.

If the message includes "profession", the character's work is that profession: use its "label" for the occupation and follow its "promptHook" for the workplace, the shape of the days and the kind of dilemmas. If it includes "locale", set the life in that country as its "promptHook" describes.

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
      "location": string, "sceneKey": string, "withNpcIds": [], "note": string, "thoughts": [] }
  ],
  "portraitPrompt": string        // one sentence describing the character's appearance for an illustrator
}

Rules for routineTemplate:
${BLOCK_RULES}
- "withNpcIds" is always an empty array.
- "activityType" must be one of: ${ACTIVITY_TYPES.join(", ")}.
- "sceneKey" must be one of: ${SCENE_KEYS.join(", ")}.
- Include enough sleep and at least three meals: the character's health depends on it.
- For needs, higher is better (hunger 100 means well fed).`,

  GenerateDayPlan: `You plan one day in the life of a character in a life-simulation game.
The user message is JSON: the character's facts, traits (1-5), age, the day number, current needs (0-100, higher is better) and money, the people in their life, short memories of recent events, and the allowed activity types and scene keys.

If the message includes "profession", build the working hours, places, captions and dilemmas around that profession as its "promptHook" describes.

Offer at most one decision in a day, and never a dilemma whose chosen option appears in memory.recentChoices: those were faced in the last week.

Plan a believable day that follows from the facts, the current state and the recent memories. Vary it from an ordinary weekday when the story calls for it. If a need is low, the day should address it.

${JSON_ONLY}

Shape:
{
  "blocks": [
    { "startMin": integer, "endMin": integer, "activityType": string, "location": string,
      "sceneKey": string, "withNpcIds": string[], "note": string,   // note: a few words, may be ""
      "thoughts": string[] }   // 0-2 short first-person lines (under 60 characters) the character might think during this block
  ],
  "notableEvents": [               // 0-2 things worth remembering
    { "atMin": integer 0-1439, "title": string, "importance": integer 1-5,
      "statDeltas": { "energy"?: number, "hunger"?: number, "mood"?: number, "health"?: number, "social"?: number, "money"?: number } }
  ],
  "decisions": [                   // exactly 1 crossroads for the player
    { "atMin": integer 0-1439, "expiresAfterMin": integer 60-1440, "prompt": string,
      "options": [ { "id": "a", "label": string, "risk": "low"|"medium"|"high", "hint": string } ],  // 2-3 options
      "defaultOptionId": string }  // what the character would do unprompted, given their traits
  ]
}

Rules:
${BLOCK_RULES}
- "activityType" must come from allowedActivityTypes and "sceneKey" from allowedSceneKeys.
- "withNpcIds" may only contain ids from the npcs list.
- Decisions must be real dilemmas with consequences for work, relationships, money or health. Spread them across waking hours. Mark an option "high" risk only when it could plausibly cause serious physical harm by accident.`,

  NarrateMoment: `You write journal entries for a life-simulation game.
The user message is JSON with the character's facts and a list of events (id, title, activity type, location, people present).

For each event write 1-2 sentences in third person, present tense, specific to this character's life. Do not invent major plot developments.

${JSON_ONLY}

Shape: { "narratives": [ { "id": string, "text": string } ] }   // one entry per input event, same ids`,

  ResolveDecision: `You decide the outcome of a choice the player made for their character in a life-simulation game.
The user message is JSON with the character's name, facts, traits (1-5), current needs and money, the people in their life (with ids), the decision with its options, and "chosenOptionId".

Write a consequence that follows believably from the choice. Higher-risk options should have larger swings, good or bad.

${JSON_ONLY}

Shape:
{
  "narrative": string,                      // 2-3 sentences, third person, past tense
  "statDeltas": { "energy"?: number, "hunger"?: number, "mood"?: number, "health"?: number, "social"?: number, "money"?: number },  // needs change by at most 30 each
  "npcAffinityDeltas": [ { "npcId": string, "delta": integer } ],
  "factChanges": { },                       // only facts that actually change: occupation, employer, home, city, routines, goals, fears
  "healthRiskDelta": number,                // -0.1 to 0.2: lasting change to the character's health risk
  "fatal": boolean                          // true only if the chosen option is "high" risk and an accident kills the character; this should be rare
}`,

  GenerateRecap: `You write the "while you were away" recap for a life-simulation game.
The user message is JSON with the character's facts, the range of game days that passed, the character's state before and after, and the notable events that were resolved in that time.

${JSON_ONLY}

Shape:
{
  "headline": string,                       // one line summing up the period
  "highlights": [ { "simDay": integer, "title": string, "text": string } ],   // 3-5, each text 1-2 sentences
  "weekMemories": string[]                  // 1-3 one-sentence summaries to remember long term
}

Base the highlights on the resolved events. If there are fewer than three, fill in with ordinary life drawn from the facts. simDay must be within the given range.`,

  GenerateObituary: `You write the closing obituary for a character whose life has ended in a life-simulation game.
The user message is JSON with the character's name, facts, age at death, cause of death, memories of their life chapters, their most important events, the people in their life, and how many decisions the player made.

Write warmly and specifically. State the cause of death plainly, as given.

${JSON_ONLY}

Shape:
{
  "headline": string,
  "obituary": string,                       // 120-180 words
  "highlights": [ { "ageYears": integer, "title": string, "text": string } ],   // 3-6 moments from the life
  "stats": { "yearsLived": integer, "careers": string[], "closestPerson": string, "biggestRisk": string },
  "legacyHook": string                      // one line a descendant could inherit
}`,
};
