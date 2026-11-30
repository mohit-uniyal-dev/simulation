# 03 — Architecture and UI

## Overview

```
React Native (Expo) app  <--REST/JSON-->  API server  -->  Postgres
                                              |
                                              +--> Sim engine (deterministic, in-process)
                                              +--> LLM gateway (schema validation, safety, fallbacks, budget caps)
                                              +--> Push notifications (scheduled sends)
```

Data shapes and contracts are defined in `02-data-and-contracts.md`.

## Backend

### Lazy, timestamp-based simulation
- There is no always-on loop per character. The game clock is computed from real timestamps (1 real minute = 1 game hour).
- "The simulation keeps running while the app is closed" is achieved by resolving elapsed time when the user next opens the app: the engine advances from `lastAdvancedSimMinutes` to now, applying plan blocks, need changes, expired decisions, and mortality checks.
- Inactive users trigger no compute and no LLM calls.

### Sim engine (no LLM)
- Applies fixed need deltas per activity type, emits timeline events, auto-resolves expired decisions to the character's default option, and runs the daily mortality check.
- Uses random draws seeded by `(characterId, simDay)` so runs are reproducible in tests.
- Skipped game days are resolved from the character's routine template.

### LLM gateway
- The LLM is used for: the life story (once), one day plan per observed game day, on-demand narration of events the user views, resolving decisions the user makes, the absence recap, and the obituary.
- Every call goes through one gateway that adds the shared safety block, validates output against a JSON schema, retries once, falls back to templates, runs a moderation pass, and enforces per-user daily caps.
- Safety rule enforced here: deaths are storyline, accident, or health based; self-harm is never generated.

### Notifications
- When a day plan is generated, pushes for its decisions are scheduled at that moment. No polling job.
- Capped per user per real day and silenced during quiet hours.

### Suggested stack
- API: Node.js with TypeScript, Postgres, schema validation shared with the client (for example Zod).
- Hosting: any single-region container or serverless host is enough for the demo.
- Image generation for the portrait: one call per character at confirm time.

## Mobile app (React Native with Expo)

### Visual approach: composable 2D scenes
No 3D and no per-user generated environments. The look comes from a fixed, reusable art set:

- **Scene cards:** about 30–50 illustrated backgrounds keyed by `sceneKey` (for example `home_bedroom_sleep`, `office_desk_work`, `gym_workout`, `cafe_social`). Each card has day, evening, and night colour variants applied as tints.
- **Layered modular avatar:** body, skin, hair, outfit, and accessory layers composed at runtime, with 4–6 poses (standing, sitting, sleeping, walking, eating, exercising) chosen by activity type.
- **AI portrait:** one generated portrait per character, used on the profile, the story screen, and the obituary.
- **Light motion:** small looping animations (breathing, steam, rain, ambient particles) so scenes feel alive without animated characters.

Inspiration: text-led life sims for the journal, virtual-pet and idle games for the check-in loop, and real-time town sims for the feeling that life continues without you.

### Screens
1. **Onboarding:** trait picker (6–8 categories), avatar builder, story preview with re-roll, confirm.
2. **Home (live):** scene card with avatar on top, game clock and age, needs bars, current activity caption, pending crossroads badge, nudge button. Below it, the live timeline/journal feed.
3. **Timeline / journal:** scrollable feed grouped by game day; each entry has an icon, title, and narrative; important events are visually larger.
4. **Crossroads sheet:** prompt, 2–3 options with risk hints, expiry countdown, then a consequence reveal.
5. **While You Were Away:** shown on open after more than one skipped game day; headline plus 3–5 highlight cards, then continue to Home.
6. **Life Obituary & Highlights:** portrait, cause of death, obituary text, life highlights, stats, share action, then "Start a new life" or "Continue as a descendant".
7. **Profile / settings:** life story, relationships, pause, notifications, delete.

### Client behaviour
- The client never simulates. It fetches `/now` on open and on foreground, then advances the on-screen clock locally and refetches when the current activity block ends or every 60 seconds.
- Timeline pages are cached locally; narration arrives with the page.
- If the server reports `deceased`, the app routes to the obituary screen and all inputs are disabled.

## Aging speed

- A full adult lifespan plays out over about 3–4 real weeks, so players reach life arcs and obituaries quickly.
- One game year is **25 game days** (10 real hours). `ageYears = startAgeYears + floor(simDay / 25)`.
- With the default starting age of 22, reaching 80 takes 1,450 game days, which is about 24 real days. Characters who die early finish sooner.
- The value lives in one shared constant (`GAME_DAYS_PER_YEAR`) so it can be retuned without schema changes.

## Open tuning items
- The hard age cap and the default starting age.
- Need delta values and mortality risk curve.
- Final per-day LLM caps once real per-call cost is measured.
