# Demo Plan — Playable MVP

Goal: one user can create a character, watch them live, make decisions, come back after an absence, and see the life end. Four milestones, each with a quick check. Specs: `01`, `02`, `03` in this folder.

## Milestone 1 — Foundations & Schemas

Build
- Monorepo: `server` (Node, TypeScript), `app` (Expo), `shared` (schemas and types).
- Shared schemas for every entity and AI contract in `02`.
- Postgres migrations for all tables.
- Time helpers: `simMinutes`, `simDay`, `ageYears`, with pause support.
- Stub auth (single dev user) and endpoints: `POST /characters`, `POST /characters/:id/confirm`, `GET /characters/:id/now` returning a hard-coded activity.
- LLM gateway skeleton with a mock provider, the shared safety block, validation, and one retry.
- `GenerateLifeStory` wired to the real model.

Verification check
- Unit tests pass for time helpers (24 real minutes = 1 game day; pause excluded).
- Schema tests reject an invalid day plan (gap in blocks, unknown `sceneKey`).
- Creating a character via curl returns a valid life story and stores it; `GET /now` returns the correct `simMinutes` one minute later (+60).

## Milestone 2 — Lazy Sim Engine, Mortality Rules & AI DayPlan Generator

Build
- Engine `advance(character, now)`: apply plan blocks, need deltas, emit events, update `SimState`.
- Routine-template resolution for skipped days; auto-resolve expired decisions.
- Mortality: `healthRisk` accumulation, seeded daily draw, hard age cap, `deceased` transition with `causeOfDeath`.
- `GenerateDayPlan` with caching per `(characterId, simDay)`, daily cap, and template fallback.
- `NarrateMoment` (batched, on demand) and `GET /timeline`.
- Cost logging per LLM call.
- A dev-only time-travel endpoint to shift `simStartedAt`.

Verification check
- Engine tests: same seed gives identical results; advancing 1 day in one step equals advancing in 24 steps.
- A character forced to critical needs dies within the expected window with cause `neglect`; a character at the age cap dies with `old_age`; no further events are emitted after death.
- Time-travel 30 real days: zero `GenerateDayPlan` calls for skipped days.
- Safety test: 50 generated plans and consequences pass the self-harm filter.
- Measured cost for a simulated active month (4 opens a day) is at or under $0.15; adjust caps if not.

## Milestone 3 — Interactive React/Expo Timeline & Scene Card UI

Build
- Onboarding: trait picker, avatar builder, story preview, re-roll, confirm.
- Home: scene card (start with 8–10 placeholder cards), layered avatar with poses, game clock, needs bars, activity caption.
- Timeline/journal feed with paging and on-demand narration.
- Local clock ticking plus refetch on activity end and on foreground.
- Time-of-day tints.

Verification check
- On a device or simulator: complete onboarding in under 2 minutes and land on a live scene.
- Leave the app open for 3 minutes: the clock advances 3 game hours and the scene changes when the activity changes.
- Background the app for 5 minutes and reopen: scene and timeline reflect the elapsed time with no manual refresh.
- Every `sceneKey` returned by the server renders a card (no blank scenes).

## Milestone 4 — Decision Crossroads, "While You Were Away" Recap & Life Obituary Screen

Build
- Decisions: pending list, crossroads sheet with countdown, `POST /decisions/:id/choose`, `ResolveDecision`, consequence reveal, expiry handling.
- Nudges from a fixed list.
- `GenerateRecap`, `GET /recap`, and the recap screen on open after more than one skipped game day.
- `GenerateObituary`, `GET /obituary`, the obituary screen, "Start a new life" and "Continue as a descendant" (`POST /legacy`).
- Push notifications for decisions with the daily cap and quiet hours.

Verification check
- Choose a high-risk option: stats and timeline change, and the consequence appears in the journal.
- Let a decision expire: it resolves to the default option and `choose` returns `409 decision_expired`.
- Time-travel 2 real days and open: the recap shows 3–5 highlights, then Home.
- Force a death: the app routes to the obituary, inputs are disabled, and writes return `409 character_deceased`.
- Create a descendant: the new character has `parentCharacterId` set and references the legacy hook in its story.
- No more than the capped number of pushes arrives in one real day.

## Demo script (5 minutes)

1. Create a character and confirm the story.
2. Watch the live scene and read the journal.
3. Answer a crossroads and see the consequence.
4. Time-travel two days and show the recap.
5. Time-travel to end of life and show the obituary, then start a descendant.
