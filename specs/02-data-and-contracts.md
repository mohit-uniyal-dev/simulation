# 02 — Data and Contracts

All ids are UUIDs. All real timestamps are ISO-8601 UTC. Game time is stored as `simMinutes`: whole game minutes since the character's simulation start. Every table except `User` is keyed by `characterId`.

## 1. Time model

```
simMinutes = floor((nowReal - simStartedAt - totalPausedMs) / 1000)   // 1 real second = 1 game minute
simDay     = floor(simMinutes / 1440)
ageYears   = startAgeYears + floor(simDay / GAME_DAYS_PER_YEAR)       // GAME_DAYS_PER_YEAR = 25
```

1 real minute = 1 game hour. 1 game day = 24 real minutes. 1 game year = 25 game days = 10 real hours, so age 22 to 80 takes about 24 real days. While a character is paused, `nowReal` is replaced by `pausedAt`.

## 2. Entities

### User
| Field | Type | Notes |
|---|---|---|
| id | uuid | |
| authProvider, authSubject | string | |
| timezone | string | IANA, used only for notification quiet hours |
| notificationPrefs | json | `{ enabled, quietHours: {start, end}, maxPerDay }` (default `maxPerDay` 4) |
| activeCharacterId | uuid? | at most one active character |
| createdAt | timestamp | |

### Character
| Field | Type | Notes |
|---|---|---|
| id | uuid | |
| userId | uuid | |
| parentCharacterId | uuid? | set for a legacy descendant |
| name, gender, startAgeYears | | |
| traits | json | onboarding answers, see `Traits` below |
| avatar | json | layered parts: `{ body, skin, hair, hairColor, outfit, accessory }` |
| portraitUrl | string? | one AI-generated portrait |
| status | enum | `draft` \| `active` \| `paused` \| `deceased` |
| simStartedAt | timestamp? | set on confirm |
| totalPausedMs | int | |
| pausedAt | timestamp? | set while `status = paused` |
| rerollsUsed | int | max 2 |
| diedAtSimMinutes | int? | |
| causeOfDeath | json? | `{ category, description }`, category is `old_age` \| `illness` \| `accident` \| `neglect` \| `risky_decision` \| `story_event` |
| endingSummary | json? | output of `GenerateObituary` |

`Traits`: `{ temperament, ambition, sociability, riskTolerance, healthHabits, values[], interests[], background }`. Scalar traits are 1–5.

### LifeStory (1:1 with Character)
| Field | Type | Notes |
|---|---|---|
| backstory | text | 150–250 words |
| facts | json | `{ occupation, employer, home, city, routines[], goals[], fears[] }`; the canonical truth fed to every prompt |
| chapter | string | current life chapter title |
| routineTemplate | json[] | plan blocks covering 0–1440; used for skipped days and as the plan fallback |

### Npc
`id, characterId, name, role (family|partner|friend|colleague|rival|other), affinity (-100..100), summary, alive`

### SimState (1:1 with Character)
| Field | Type | Notes |
|---|---|---|
| lastAdvancedSimMinutes | int | how far the engine has resolved |
| currentActivity | json | `{ type, location, sceneKey, withNpcIds[], startedAt, endsAt }` (sim minutes) |
| needs | json | `{ energy, hunger, mood, health, social }`, each 0–100 |
| money | int | |
| healthRisk | number | 0–1 accumulated mortality risk |
| lowNeedsStreakDays | int | consecutive game days with any critical need |

### DayPlan
| Field | Type | Notes |
|---|---|---|
| characterId, simDay | | unique together |
| source | enum | `llm` \| `template` |
| blocks | json[] | `{ startMin, endMin, activityType, location, sceneKey, withNpcIds[], note }`, covers 0–1440 without gaps |
| createdAt | timestamp | |

### Event (timeline / journal)
`id, characterId, simMinutes, simDay, activityType, sceneKey, title, narrative?, statDeltas, importance (1–5), kind (routine|notable|decision_result|nudge_result|death), decisionId?`

`narrative` is null until `NarrateMoment` fills it on first view.

### Decision (crossroads)
| Field | Type | Notes |
|---|---|---|
| id, characterId, simDay | | |
| prompt | string | |
| options | json[] | `{ id, label, risk (low|medium|high), hint }`, 2–3 options |
| defaultOptionId | string | what the character does if the user is absent |
| createdAtSimMinutes, expiresAtSimMinutes | int | |
| status | enum | `pending` \| `chosen` \| `expired_auto` |
| chosenOptionId | string? | |
| consequence | json? | `{ narrative, statDeltas, npcAffinityDeltas, factChanges, healthRiskDelta, fatal }` |

### Nudge
`id, characterId, text (from a fixed list in MVP), createdAtSimMinutes, outcome (followed|ignored), eventId`

### Memory
`id, characterId, level (day|week|chapter), fromSimDay, toSimDay, summary`

Prompts receive: `LifeStory.facts`, the latest chapter memory, the latest 2 week memories, and the latest 3 day memories.

## 3. Engine rules (deterministic, no LLM)

- **Advance:** on any read, resolve from `lastAdvancedSimMinutes` to now. Apply each plan block's fixed per-activity need deltas and emit `Event` rows.
- **Skipped game days** (no plan was generated because nobody was watching) are resolved from the character's routine template, with expired decisions auto-resolved to `defaultOptionId`. No LLM calls are made for skipped days.
- **Mortality check**, once per resolved game day:
  - `healthRisk` rises with age, low `health`, `lowNeedsStreakDays`, and `healthRiskDelta` from decisions.
  - Death occurs when a seeded random draw falls below the daily risk, when a decision consequence is `fatal`, or at the hard age cap.
  - On death: set `status = deceased`, `diedAtSimMinutes`, `causeOfDeath`; stop advancing; call `GenerateObituary` on next open.
- Random draws are seeded by `(characterId, simDay)` so results are reproducible and testable.

## 4. AI contracts

All calls return JSON validated against a schema. On validation failure: retry once, then use the listed fallback. Every prompt includes the shared safety block.

**Shared safety block (verbatim in every system prompt):**
> Never generate, depict, suggest, or imply self-harm or suicide, as an event, a cause of death, a decision option, or a thought. Deaths may only result from old age, illness, accident, neglect of health, or dramatic external storyline events. Keep all content suitable for a general audience: no sexual content, no graphic violence, no hate.

Output is also checked by a keyword and moderation pass before being stored.

### 4.1 GenerateLifeStory
Called on onboarding and re-roll.
```json
// in
{ "name": "string", "gender": "string", "startAgeYears": 24, "traits": { } }
// out
{
  "backstory": "string",
  "facts": { "occupation": "", "employer": "", "home": "", "city": "", "routines": [], "goals": [], "fears": [] },
  "chapter": "string",
  "npcs": [ { "name": "", "role": "friend", "affinity": 40, "summary": "" } ],
  "initialState": { "needs": { "energy": 80, "hunger": 70, "mood": 70, "health": 85, "social": 60 }, "money": 1200 },
  "routineTemplate": [ { "startMin": 0, "endMin": 420, "activityType": "sleep", "location": "home", "sceneKey": "home_bedroom_sleep" } ],
  "portraitPrompt": "string"
}
```
Fallback: show an error and let the user retry (no silent template for the story).

### 4.2 GenerateDayPlan
Called at most once per game day, and only for a game day the user is actually observing (see budget).
```json
// in
{ "facts": { }, "traits": { }, "ageYears": 31, "simDay": 2560, "state": { "needs": { }, "money": 0 },
  "npcs": [ ], "memory": { "chapter": "", "weeks": [], "days": [] },
  "allowedActivityTypes": [ ], "allowedSceneKeys": [ ] }
// out
{
  "blocks": [ { "startMin": 0, "endMin": 420, "activityType": "sleep", "location": "home", "sceneKey": "home_bedroom_sleep", "withNpcIds": [], "note": "" } ],
  "notableEvents": [ { "atMin": 780, "title": "", "importance": 3, "statDeltas": { "mood": 5 } } ],
  "decisions": [ {
    "atMin": 600, "expiresAfterMin": 360, "prompt": "",
    "options": [ { "id": "a", "label": "", "risk": "low", "hint": "" } ],
    "defaultOptionId": "a"
  } ]
}
```
Constraints: blocks cover 0–1440 with no gaps; 2–3 decisions; `sceneKey` must be in `allowedSceneKeys`. Fallback: routine template plus one decision from a static pool.

### 4.3 NarrateMoment
Called on demand when the user views an event with no narrative. Batched: up to 10 events per call.
```json
// in  { "facts": { }, "events": [ { "id": "", "title": "", "activityType": "", "location": "", "withNpcs": [] } ] }
// out { "narratives": [ { "id": "", "text": "1-2 sentences" } ] }
```
Fallback: a per-activity template sentence.

### 4.4 ResolveDecision
Called when the user chooses. Expired decisions do not call the LLM.
```json
// in  { "facts": { }, "traits": { }, "state": { }, "decision": { }, "chosenOptionId": "b" }
// out { "narrative": "", "statDeltas": { }, "npcAffinityDeltas": [ { "npcId": "", "delta": -10 } ],
//       "factChanges": { "occupation": "" }, "healthRiskDelta": 0.02, "fatal": false }
```
`fatal` is only accepted when the chosen option's `risk` is `high`. Fallback: fixed deltas by risk level.

### 4.5 GenerateRecap
Called once on open if more than 1 game day was skipped.
```json
// in  { "facts": { }, "fromSimDay": 10, "toSimDay": 70, "stateBefore": { }, "stateAfter": { }, "resolvedEvents": [ ] }
// out { "headline": "", "highlights": [ { "simDay": 12, "title": "", "text": "" } ], "weekMemories": [ "" ] }
```
3–5 highlights. Its `weekMemories` are stored as `Memory` rows, so skipped time still has continuity.

### 4.6 GenerateObituary
Called once after death. Result is stored in `Character.endingSummary`.
```json
// in  { "name": "", "facts": { }, "ageAtDeath": 67, "causeOfDeath": { "category": "illness", "description": "" },
//       "chapterMemories": [ ], "topEvents": [ ], "npcs": [ ], "decisionsMade": 0 }
// out {
//   "headline": "", "obituary": "120-180 words",
//   "highlights": [ { "ageYears": 30, "title": "", "text": "" } ],
//   "stats": { "yearsLived": 43, "careers": [], "closestPerson": "", "biggestRisk": "" },
//   "legacyHook": "one line a descendant could inherit"
// }
```
Fallback: a template obituary from facts and top events.

### 4.7 SummarizeMemory
Rolls day memories into week and chapter memories. Runs inside the same open that generates a day plan.

## 5. LLM budget

Target: inactive users cost $0; active users stay under about $0.15 per month.

At 60 game days per real day, one plan per elapsed game day would mean about 1,800 plan calls a month, which cannot fit the target. So:

- `GenerateDayPlan` runs only for the game day in progress when the user opens the app, cached per `(characterId, simDay)`.
- Hard cap: 4 plan generations per user per real day; beyond that the routine template is used.
- All skipped days use the deterministic engine plus one `GenerateRecap` call.
- Nothing runs for users who do not open the app. Notifications for pending decisions are scheduled at plan-generation time, not by a polling job.
- Use a small, fast model tier. The exact per-call cost must be measured in Milestone 2 and the caps adjusted to hit the target.

## 6. REST API

Auth: bearer token on every request. Every `GET` under a character first advances the simulation to now.

| Method and path | Purpose | Response |
|---|---|---|
| `POST /auth/session` | sign in | `{ token, user }` |
| `POST /characters` | create draft from `{ name, gender, startAgeYears, traits, avatar }` | `{ character, lifeStory }` |
| `POST /characters/:id/reroll` | regenerate story (max 2) | `{ lifeStory, rerollsLeft }` |
| `POST /characters/:id/confirm` | start the simulation | `{ character }` |
| `GET /characters/:id/now` | live scene | `{ simMinutes, simDay, ageYears, status, currentActivity, needs, money, pendingDecisions[], recapAvailable }` |
| `GET /characters/:id/timeline?beforeSimMinutes=&limit=` | journal feed, newest first, narrated on demand | `{ events[], nextCursor }` |
| `GET /characters/:id/recap` | "While You Were Away" | `{ headline, highlights[], fromSimDay, toSimDay }` or `204` |
| `GET /characters/:id/decisions?status=pending` | crossroads | `{ decisions[] }` |
| `POST /decisions/:id/choose` | body `{ optionId }` | `{ decision, consequence, state }`; `409` if expired |
| `POST /characters/:id/nudges` | body `{ nudgeKey }` | `{ nudge, event }` |
| `GET /characters/:id/obituary` | deceased only | `{ causeOfDeath, endingSummary, ageAtDeath }` |
| `POST /characters/:id/legacy` | create descendant draft | `{ character, lifeStory }` |
| `POST /characters/:id/pause`, `/resume` | pause the clock | `{ character }` |
| `DELETE /characters/:id`, `DELETE /me` | deletion | `204` |
| `PUT /me/notifications` | prefs and push token | `{ notificationPrefs }` |

Errors: `{ error: { code, message } }`. Codes: `not_found`, `forbidden`, `decision_expired`, `character_deceased`, `reroll_limit`, `active_character_exists`, `generation_failed`.

Writes against a `deceased` character return `409 character_deceased`.
