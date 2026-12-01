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
| profession | enum | `student`, `teacher`, `doctor`, `scientist`, `construction`, `designer` (default). Fixed for the life. See section 8 |
| locale | string | country code of a locale pack, default `IN`; `GLOBAL` is the placeless pack. Fixed for the life. See section 7 |
| traits | json | onboarding answers, see `Traits` below |
| avatar | json | layered parts: `{ body, skin, hair, hairColor, outfit, accessory }` |
| portraitUrl | string? | one AI-generated portrait |
| status | enum | `draft` \| `active` \| `paused` \| `deceased` \| `abandoned` (ended early by the player; kept, never advanced, not the user's active character) |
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
| currentActivity | json | `{ type, location, sceneKey, withNpcIds[], startedAt, endsAt, note, thoughts[] }` (sim minutes) |
| needs | json | `{ energy, hunger, mood, health, social }`, each 0–100 |
| money | int | |
| healthRisk | number | 0–1 accumulated mortality risk |
| lowNeedsStreakDays | int | consecutive game days with any critical need |
| effects | json[] | active status effects: `{ kind, untilSimMinutes, label, sourceDecisionId? }`, `kind` is `bandaged` \| `exhausted` \| `inspired` \| `heartbroken`. Pruned as time advances; a new effect replaces the current one |

### DayPlan
| Field | Type | Notes |
|---|---|---|
| characterId, simDay | | unique together |
| source | enum | `llm` \| `template` |
| blocks | json[] | `{ startMin, endMin, activityType, location, sceneKey, withNpcIds[], note, thoughts[] }`, covers 0–1440 without gaps. `thoughts` holds up to three short first-person lines shown in the thought bubble |
| createdAt | timestamp | |

### Event (timeline / journal)
`id, characterId, simMinutes, simDay, activityType?, sceneKey?, location?, withNpcIds[], title, narrative?, statDeltas, importance (1–5), kind (routine|notable|decision_result|nudge_result|death), decisionId?`

`narrative` is null until `NarrateMoment` fills it on first view. Events scheduled by a day plan are stored with `applied = false` (server-only column) until the engine reaches their minute and applies their stat changes.

### Decision (crossroads)
| Field | Type | Notes |
|---|---|---|
| id, characterId, simDay | | |
| prompt | string | |
| options | json[] | `{ id, label, risk (low|medium|high), hint }`, 2–3 options |
| defaultOptionId | string | what the character does if the user is absent |
| presenter | json | who brings the decision onto the stage: `{ kind, npcId? }`, `kind` is `npc` \| `phone` \| `letter` \| `self` |
| line | string? | what the presenter says in their speech bubble, at most 90 characters. The full `prompt` is shown when the choice tray opens |
| defaultOutcome | json? | what happens if the character decides alone: `{ narrative, statDeltas, npcAffinityDeltas, statusEffect? }`. Written with the plan, never fatal. Without one, the fixed consequence by risk level is used |
| createdAtSimMinutes, expiresAtSimMinutes | int | |
| status | enum | `pending` \| `chosen` \| `expired_auto` |
| chosenOptionId | string? | |
| consequence | json? | `{ narrative, statDeltas, npcAffinityDeltas, factChanges, healthRiskDelta, fatal, statusEffect? }`, where `statusEffect` is `{ kind, days }` with `days` 1 or 2 |

### Nudge
`id, characterId, text (from a fixed list in MVP), createdAtSimMinutes, outcome (followed|ignored), eventId`

### Memory
`id, characterId, level (day|week|chapter), fromSimDay, toSimDay, summary`

Day-plan prompts receive: `LifeStory.facts`, the current chapter title, the latest 2 week memories, and the titles of notable events from the last 3 game days. In the demo, week memories come from `GenerateRecap`; `SummarizeMemory` rollups are not wired yet.

### Recap (server-side)
`id, characterId, fromSimDay, toSimDay, stateBefore, stateAfter, headline?, highlights?, seen, createdAt`

Created when more than one skipped game day is resolved. Content is generated on the first `GET /recap`, which also marks it seen.

### LlmCall (server-side cost log)
`id, userId, characterId?, contract, provider, model, inputTokens, outputTokens, estimated, costUsd, ok, createdAt`

One row per provider call, including retries. `estimated` is true when token counts were derived from text length.

## 3. Engine rules (deterministic, no LLM)

- **Advance:** on any read, resolve from `lastAdvancedSimMinutes` to now, one game minute at a time in integer units, so resolving a span in one step or many gives identical results.
- **Needs:** each activity type has fixed per-hour changes to energy, hunger, mood, health, social and money. Hunger below 15, energy below 10 or mood below 10 wears health down.
- **Observed days** have a stored `DayPlan`: every block emits a routine `Event`.
- **Skipped game days** (no plan, because nobody was watching) use the routine template and emit no routine events. Each has a 12% seeded chance of one notable happening from a fixed list. No LLM calls are made for skipped days.
- **Expired decisions** resolve to `defaultOptionId` with a fixed consequence by risk level. This is never fatal.
- **Mortality check**, once per completed game day, using one seeded draw:
  - A day is critical if hunger < 15, energy < 15 or health < 20. Consecutive critical days count in `lowNeedsStreakDays`.
  - `healthRisk` grows on critical and low-health days, decays on healthy days, and is changed by `healthRiskDelta` from decisions.
  - Daily risk is the sum of: neglect (from a streak of 3 or more days; certain at 5 days with health at 0), illness (`healthRisk` × 0.04), accident (scaled by the `riskTolerance` trait), and age (annual hazard `0.0003 × e^(0.09 × (age − 20))`, spread over 25 days).
  - The age cap is 95: a character who reaches it dies of `old_age` at the end of that day.
  - A player choice kills only when the consequence is `fatal` and the chosen option was `high` risk; the cause is `risky_decision`.
  - On death: set `status = deceased`, `diedAtSimMinutes`, `causeOfDeath`; clear the user's active character; close pending decisions; stop advancing. `GenerateObituary` runs on the first `GET /obituary`.
- Random draws are seeded by `(characterId, simDay, purpose)` so results are reproducible and testable.
- **Money scale:** money earned and spent by activities is multiplied by the locale pack's `moneyScale` (1 for Global, 25 for India), so amounts are believable in the local currency.
- **Status effects:** when a decision resolves, its `statusEffect` is stored with an end time of `days × 1440` game minutes from now. If the outcome names none, one is derived: health change of −15 or worse gives `bandaged` for 2 days; energy change of −20 or worse gives `exhausted` for 1 day; mood change of +15 or better gives `inspired` for 1 day; an affinity change of −15 or worse for a partner or friend gives `heartbroken` for 2 days. The first matching rule in that order wins. A decision that expires and is resolved by the character alone creates an effect by the same rules. Effects do not change needs or mortality.
- `exhausted` is also reported in `/now` whenever energy is below 20, without being stored.

### Start of a life
- `LIFE_STARTS_AT_MINUTES = 450`. On activation `simStartedAt` is set 450 real seconds in the past and `lastAdvancedSimMinutes` to 450, so the clock reads 07:30 and the night before is never simulated.

### Crossroads rules
- `GenerateDayPlan` returns one decision (the schema allows at most two); the service keeps the first.
- The plan's memory carries `recentChoices`: the option labels of every decision resolved in the last seven game days. The keyless provider never offers a dilemma with one of those labels; when its whole pool is on cooldown it takes the one faced longest ago. A real model is told the same.
- Day 0: the decision is placed at 08:45 and has no high-risk option. Later days: 10:00 on even days, 18:30 on odd days.
- **Emergency loan.** `SimState.debtDays` counts days that ended at or below zero. When it reaches 2 (and every third day after), the day's decision is replaced by the loan crossroads from `engine/loan.ts`: presenter is the family NPC, or a phone call when there is none; default option is to take it. Amounts before the money scale: loan 600, advance 360.

### Bonds
- **Scale.** A story gives each person an affinity on -100..100. It is stored at a quarter of that (`seedBond`), so a typical crossroads change of 3-10 moves a bond a tier in two or three choices. Migration 007 rescales lives that already exist.
- **Tiers** (`shared/bonds.ts`): Estranged ≤ -15; Tense -14..-4; Acquaintance -3..7; Close Friend 8..19; Confidant ≥ 20.
- **What moves a bond:** `npcAffinityDeltas` from a resolved decision (chosen or defaulted), and the monthly ease of +1 for anyone at -4 or below, up to -3. Nothing else.
- **Crossing a tier** writes a `notable` event of importance 3 (so it is a diary highlight and a `major_event` notification) titled for the new tier, for example "Tanvi is a Confidant now" or "Things have turned Tense with Vikram". After a player's choice the ripple entry for that person carries `tier`.
- **Confidant loan.** When the loan crossroads is raised and a non-family NPC is a Confidant, option `b` is "Accept <first name>'s interest-free loan": the full loan amount, mood +4, bond +2.
- `GET /now` `people[]` gains `tier`, `tierLabel`, `roleLabel` and `status`.

### Want and Fear
- `SimState.aims = { want, fear, wantsDone, fearsMet }`; each aim is `{ kind, text, target?, npcId?, tier?, streak?, hits? }`. Rolled on the first read of a life and stored with the advance that changes them.
- **Want kinds:** `save` (balance reaches `target`: the next multiple of 200 x money scale that is at least one step above the balance), `bond` (a named person reaches the next tier up), `energy` (lowest energy of the day stays above 30 for 3 game days running).
- **Fear kinds:** `debt` (balance at or below zero), `bond_drop` (a named person falls a tier), `exhausted` (lowest energy of the day under 20 on two days within seven).
- The engine reports one `dayEnds` entry per game day (`minEnergy`, closing `money`), so streaks are counted correctly across a long absence.
- **Evaluation** happens whenever the simulation catches up. At most one Want and one Fear resolve per catch-up. Kinds take turns and a kind that does not apply is skipped.
- **Payoff.** Want: mood +10, an `inspired` effect for one game day, a `notable` event "Got there: <text>". Fear: mood -8 and "It happened: <text>". Both are importance 3 and raise a `major_event` notification.
- `GET /now` returns `want` and `fear` as `{ text }` or null.

### Keepsakes
- `SimState.keepsakes: { key, kind, name, day, from }[]`, oldest first. `kind` is `photo`, `planter`, `lamp`, `trophy`, `coin_jar` or `journals`; `key` is unique within a life (`photo:<npcId>`, `lamp`).
- Checked whenever the simulation catches up, from state alone, so each is awarded once however time is sliced: Confidant tier with a non-family NPC (photo, one per person) or a family NPC (planter); balance at or above 4000 x money scale (lamp); game day 25, or a starting age of 35 or more (trophy); `mind.debtSeen` and a balance above twice the low-cash line (coin jar); `aims.wantsDone >= 3` (journals).
- Each arrival writes a `notable` event of importance 3, "A keepsake: <name>", and so a `major_event` notification.
- `GET /now` returns `keepsakes`; the client shows the newest `KEEPSAKE_SLOTS` (6). `GET /obituary` returns `keepsakes` and `traits`.

### Traits
- `SimState.mind = { traits: { key, name, day }[] (max 3), offers: key[], declined: key[], counts: { late, hustle, people, pushed }, debtSeen }`.
- **Counting.** A resolved decision (chosen or defaulted) adds to `hustle` when it pays, `people` when the summed affinity change is positive, `pushed` when it costs 10 energy or more. A choice or a nudge made between 22:00 and 05:00 adds to `late`. The engine's per-day record adds `late` for a day that ended awake and `pushed` for a day with work done under 30 energy. A savings Want fulfilled adds 2 to `hustle`.
- **Offering.** At a count of 3 the trait joins `offers` unless it is held, offered or declined, or the held and offered traits already fill the three slots. A `notable` event of importance 2, "A pattern: <name>", marks it.
- `POST /characters/:id/traits { key, accept }` moves an offer to `traits` or to `declined`. 400 if it is not on offer.
- **Effects in the engine** (`EngineInput.traits`): `night_owl` halves energy loss outside sleep from 20:00 to 02:00; `frugal_hustler` multiplies block costs by 0.75; `people_first` multiplies the mood gain of `socialize` by 1.5; `workaholic` removes the mood loss of `work`. All are applied per minute, so the engine stays deterministic.
- `GET /now` returns `mind: { slots, traits[], offers[] }`, each with `earnedBy` and `effect` text.

### Need nudges
- `POST /characters/:id/nudges { need }` → 201 `{ nudge, event, needs, money, statDeltas, readyAtSimMinutes }`. 400 when the need is 60 or more, the character is asleep or not active, or the same need was nudged in the last `NUDGE_COOLDOWN_MINUTES` (240).
- The catalog is in the shared package (`nudges.ts`): energy (chai and a snack, or a free power nap), hunger (a proper meal, or the kitchen shelf), mood, health, social. It writes a `nudge_result` event of importance 1 and a `nudges` row.

### Money rules
- **No hourly pay.** Activity rates no longer carry money.
- **Block costs.** When a block ends, `blockCost(block, day) x moneyScale` is taken off the balance: `commute` 2.4-6; `eat` or `socialize` at `cafe_social` 2-7.2, at `restaurant_eat` or `bar_social` 10; `shopping` 10-16; everything else 0. The variation is a fixed function of the day and the block, so the engine stays deterministic. Prices are rounded to whole tens when the scale is 10 or more (rupees), otherwise to whole units.
- **Payday.** At the end of every `GAME_DAYS_PER_MONTH` (30) game days, `monthlyBudget(profession, locale, age)` gives `{ pay, rent, payLabel, rentLabel }`. The net is applied and one `notable` event of importance 2 is written (so it is in the diary and its highlights but does not raise a catch-up alert), titled for example `Payday: ₹30,000 salary in, ₹10,000 rent and bills out`.
- **Stage of life.** Pay is x1 under 35, x3 under 55, x2 after; rent x1, x1.8, x1.4, capped at 800 before the scale.
- **Debt.** When the balance is at or below zero a block that would cost money costs nothing and applies mood -4 and energy -3 (and hunger -12 for a meal).
- **Pension.** From `RETIREMENT_AGE` (60): pay is 40% of the profession's starting pay, clamped to 480-720 before the scale; costs are the starting rent plus 200, labelled "bills and medicines".
- **Low cash.** `LocalePack.lowCash` (India 1500, Global 150). `GET /now` returns `lowCash` and `daysToPayday`.
- **Tester control.** `POST /dev/characters/:id/money { money }` sets the balance; same gate as the time skip.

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
- All skipped days use the deterministic engine.
- Nothing runs for users who do not open the app. Notifications for pending decisions are scheduled at plan-generation time, not by a polling job.
- Use a small, fast model tier (default `claude-haiku-5-5`).
- The gateway enforces caps per user per rolling 24 real hours. Past a cap, the caller uses its deterministic fallback:

| Contract | Cap per day | Fallback |
|---|---|---|
| `GenerateDayPlan` | 4 | routine template plus one decision from a static pool |
| `NarrateMoment` | 4 (one batch of up to 10 events per timeline request) | template sentence |
| `ResolveDecision` | 6 | fixed consequence by risk level |
| `GenerateRecap` | 1 | highlights built from stored event titles |
| `GenerateObituary` | 2 | template obituary |
| `GenerateLifeStory` | 6 | none: the request fails with `generation_failed` |

- Milestone 2 estimate for an active month (4 opens a day, mock output sizes, about 4 characters per token, Haiku 5.5 list price): about $0.09. This must be re-measured with the real model, whose reasoning tokens are not included in the estimate.

## 6. REST API

Identity (demo): the client sends an `x-device-id` header holding a random id it keeps in local storage, and the server keeps one user per device id. Requests without the header share one development user. This is not authentication and must be replaced before any real launch. Every `GET` under a character first advances the simulation to now.

The AI contract inputs for `GenerateDayPlan`, `NarrateMoment`, `ResolveDecision` and `GenerateRecap` also carry the character's `name`; `ResolveDecision` carries the `npcs` list so outcomes can change affinities by id; `GenerateLifeStory` carries `variant` (the re-roll number). Every contract input also carries `locale`: `{ code, country, currency, promptHook }` (section 7). `GenerateDayPlan` returns `presenter` and `line` for each decision, and `ResolveDecision` may return `statusEffect`.

Without an API key the server uses the mock provider, which answers every contract from a hand-written three-phase life (`server/src/llm/demoLifeStory.ts`). Daily call caps are lifted for the mock, since it costs nothing.

| Method and path | Purpose | Response |
|---|---|---|
| `POST /auth/session` | sign in | `{ token, user }` |
| `POST /characters` | create draft from `{ name, gender, startAgeYears, traits, avatar }` | `{ character, lifeStory }` |
| `GET /characters/:id` | character and story, used when the app relaunches | `{ character, lifeStory }` |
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
| `POST /characters/:id/abandon` | end this life early: sets `status = abandoned` (a deceased character keeps its status) and clears the user's `activeCharacterId`. Idempotent | `{ character }` |
| `POST /characters/:id/pause`, `/resume` | tester control: pause the clock. `403 forbidden` unless the dev routes or `DEMO_MODE=true` are on | `{ character }` |
| `DELETE /characters/:id`, `DELETE /me` | deletion | `204` |
| `PUT /me/notifications` | prefs and push token | `{ notificationPrefs }` |
| `POST /dev/characters/:id/time-travel` | outside production, or when `DEMO_MODE=true`; body `{ realMinutes }` | `{ character }` |
| `POST /dev/demo-preset` | only when `DEMO_MODE=true`; body `{ preset: fresh\|midlife\|late\|twilight, name? }`; replaces this device's active character with a ready-made one aged 22, 40, 60 or 70 | `{ character, lifeStory }` |
| `GET /health` | status for hosts and the client | `{ ok, db, llm, demoMode, timeTravel }` |

Errors: `{ error: { code, message } }`. Codes: `not_found`, `forbidden`, `decision_expired`, `character_deceased`, `reroll_limit`, `active_character_exists`, `generation_failed`.

Writes against a `deceased` character return `409 character_deceased`.

### NotificationEvent
| Field | Type | Notes |
|---|---|---|
| id, userId, characterId | uuid | |
| kind | enum | `crossroads_open` \| `acted_alone` \| `major_event` |
| title, body | string | what a push notification would show |
| decisionId | uuid? | for the two decision kinds |
| payload | json | for `acted_alone`: `{ prompt, presenterName?, chosenLabel, narrative, ripple }`; for `major_event`: `{ ripple }`. `ripple` is `{ statDeltas, people: [{ name, delta }], effect? }` |
| dueSimMinutes | int | the game minute it becomes visible: when the decision opens, or when it happened |
| createdAt, sentAt?, readAt? | timestamp | `sentAt` is set by the push sender; `readAt` when dismissed in the app |

Rules:
- `crossroads_open` is written with the day plan. It is only shown while its decision is still open.
- `acted_alone` is written when the engine resolves an expired decision. `major_event` is written for notable events the engine produces on unobserved days. At most six of these are written per advance, the most recent ones.
- Unread means `readAt` is null and `dueSimMinutes` is not in the future.

### Device (push tokens)
`userId, token, platform (ios|android|web), updatedAt`, unique on `token`.

Changes to the endpoints above for the living-world redesign:

| Endpoint | Change |
|---|---|
| `POST /characters` | body gains `locale` (default `IN`) |
| `POST /dev/demo-preset` | body gains `locale` (default `IN`); the Quick start toggle sends `IN` or `GLOBAL` |
| `GET /characters/:id/now` | response gains `locale`, `effects[]` (active status effects, including a derived `exhausted`), `visitors[]` (`{ npcId, name, role }` for the people in the current block and the presenters of pending decisions), and `latestEntry` (`{ title, simMinutes }`, the newest diary line, for the diary handle) |
| `GET /characters/:id/now` | response also gains `notifications[]`: up to ten unread `NotificationEvent`s, newest first |
| `POST /notifications/read` | new. Body `{ ids[] }`; marks this user's events read. Returns `{ read }`, the number marked |
| `POST /devices/push-token` | new. Body `{ token, platform }`; registers or refreshes this device's push token. Returns `{ ok: true }` |
| `POST /decisions/:id/choose` | response gains `ripple`: `{ statDeltas, people: [{ name, delta }], effect? }`, everything the ripple pill shows, with names resolved |

## 7. Locale packs

A locale pack is data in the shared package, keyed by country code. The client and the server read the same registry.

| Field | Type | Notes |
|---|---|---|
| code | string | `IN`, `GLOBAL`, ... |
| country | string | display name, also used in prompts |
| flag | string | emoji for the selector |
| currency | json | `{ code, symbol, numberLocale }`, for example `{ INR, ₹, en-IN }` |
| moneyScale | number | multiplier for engine money amounts and starting money |
| cities | string[] | where a life may be set |
| onboarding | json | `{ values[], interests[], backgrounds[], nameSuggestions[] }` |
| sceneDressing | json | per `sceneKey`: `{ label?, props? }` overrides |
| promptHook | string | two to four sentences for the model on how life here differs: names, money, commute, food, family, festivals, typical dilemmas |

Rules:
- The default locale is `IN`. `GLOBAL` is the fallback pack for any code without one.
- A code with no pack is still accepted. The server builds its `promptHook` from the country name, uses the Global pack for everything else, and reports the currency to the client in `/now`.
- The keyless provider needs a hand-written story pack per locale (cast, day plans, crossroads, recap and obituary text). It ships India and Global, and falls back to Global for any other code.
- All hooks and packs are subject to the shared safety block; a locale never changes the content rules.

India pack, as shipped:
- Currency ₹ with Indian digit grouping; `moneyScale` 25.
- Cities: Bengaluru, Pune, Mumbai. Commute by metro, auto or scooty. Chai and filter coffee, a tiffin from home, lunch at a darshini.
- Cast: a mentor and boss, a best friend, a romantic interest, a rival, and a parent who calls on Sundays.
- Crossroads drawn from Indian working life and family life, for example: a freelance gig paid in cash; a monsoon ride up a ghat road at dawn (high risk); presenting to the client alone; a first date on the night of the office Diwali party; lending a friend the flat deposit; an onsite offer abroad against ageing parents at home; a cousin's "sure thing" investment against a fixed deposit; meeting a family-arranged match against saying who you are already seeing; and later, bypass surgery (high risk) and a mountain pilgrimage in bad weather (high risk).

## 8. Starter professions

Profession data lives in the shared package (`professions.ts`) and is read by the client and the server.

| Field | Type | Notes |
|---|---|---|
| key | enum | `student`, `teacher`, `doctor`, `scientist`, `construction`, `designer` |
| label, vibe | string | shown on the profession card |
| startAgeYears | int | student 19, designer 22, construction 23, teacher 24, doctor 25, scientist 25 |
| startingMoney, monthlyPay | int | before the locale's `moneyScale`. India: student ₹8,000; teacher ₹25,000; designer and construction ₹30,000; scientist ₹35,000; doctor ₹45,000 |
| payLabel | string | `salary`, `allowance` or `fellowship` |
| gear | enum | what the avatar wears at work: `backpack`, `lanyard`, `coat`, `labcoat`, `hardhat`, `headphones` |
| promptHook | string | told to the model: the workplace, the shape of the days and the kind of dilemmas |

Contract changes:
- `POST /characters` takes `profession` (default `designer`). `startAgeYears` is now optional and defaults to the profession's starting age.
- `POST /dev/demo-preset` takes `profession` (default `designer`) and `gender` (`female` default, or `male`). The `fresh` preset starts at the profession's age and balance; `midlife`, `late` and `twilight` keep their ages and balances and use the profession's later job titles.
- `GET /characters/:id/now` returns `profession`.
- `GenerateLifeStory` and `GenerateDayPlan` inputs carry an optional `profession: { key, label, promptHook }`. A real model follows the hook. The first bank balance for a starting life always comes from the profession table.

Keyless story packs:
- A pack may define a **career** per profession: its own workplace and job titles, home, backstory, cast descriptions, days, dilemmas and notable events for the early phase (under 35). After that the pack's shared arc continues with the career's job titles.
- The India pack tells five careers in full (student, teacher, doctor, scientist, construction), each with three days and four dilemmas, one of them high-risk. The designer is the pack's original arc.
- The Global pack gives each profession its own workplace and titles and tells the shared days and dilemmas there.
- A re-roll keeps the profession and workplace and changes the post, the city and the pastime.
