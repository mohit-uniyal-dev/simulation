# 01 — Product and Users

## Concept

A life-simulation game. The user defines a character through a short personality setup, an LLM drafts that character's life story, and the character then lives an autonomous day-to-day life (eating, sleeping, working out, office, relationships, and more detailed activities driven by their story). The user checks in to watch the current life moment, read what happened, and steer the character at key crossroads.

The life keeps progressing while the app is closed. Whenever the user opens the app, they see where the character is in their life right now.

## Target user

Casual mobile players who enjoy short check-in sessions (1–3 minutes, several times a day) and story-driven or "idle" simulation games.

## Core rules

### Time
- **1 real minute = 1 game hour.** One full game day takes 24 real minutes; 60 game days pass per real day.
- The game clock is derived from real timestamps on the server. It does not depend on the app being open.
- **Aging:** one game year is 25 game days (10 real hours). A full adult life (age 22 to 80) lasts about 3–4 real weeks if the character survives to old age, so players experience complete life arcs and obituaries.

### Autonomy and agency
- The character lives autonomously by default. The user never has to do anything for life to continue.
- **Crossroads:** 2–3 meaningful timed decisions per game day (for example "accept the job offer?", "confront the friend?"). Each has an expiry. Choices carry real consequences for stats, relationships, and the story.
- If a decision expires unanswered, the character decides on their own, in line with their personality.
- **Nudges:** light, low-stakes suggestions the user can give at any time (for example "get some rest", "call your mother"). The character may follow or ignore a nudge depending on personality and current state.

### Mortality
- Every life ends. Not every character reaches old age.
- Causes of death: old age, poor health or neglect (sustained low needs), risky player decisions, or dramatic storyline events (accident, illness).
- **Content-safety rule:** deaths are always storyline, accident, or health based. Self-harm and suicide are never generated, depicted, or implied as a cause, option, or outcome.
- Death triggers a final **Life Obituary & Highlights** screen, then the choice to start a new character or a **legacy descendant** who inherits part of the story.

### Scope
- One active character per user in the MVP. Deceased characters remain viewable as read-only history.

## User flows

1. **Onboarding:** sign in, answer 6–8 personality setup categories, see the generated life story and portrait, re-roll up to 2 times, confirm. The simulation starts on confirm.
2. **Check-in (core loop):** open the app, see the current scene (what the character is doing, where, and with whom), read the live timeline/journal, answer any pending crossroads, optionally send a nudge.
3. **Return after absence:** a "While You Were Away" recap shows 3–5 highlights of the skipped period before the live scene.
4. **Crossroads:** a push notification announces an important decision; the user picks an option before expiry and sees the consequence play out in the timeline.
5. **End of life:** obituary and highlights screen, then start new or legacy descendant.
6. **Account:** pause the simulation, delete character, delete account, notification settings.

## Engagement and retention

The original concern: checking in is appealing but sessions are short. Approved levers:

- Crossroads with expiry give a reason to return and a sense of ownership.
- Mortality makes neglect and risky choices matter.
- "While You Were Away" recap rewards returning instead of punishing absence.
- Long story arcs (career, relationships, health) that develop over real days.
- Obituary and highlights are shareable; legacy descendants give replay value.

Notifications are capped (see 02) so the fast game clock does not produce spam.

## Out of scope for MVP

Multiple simultaneous characters, social features between users' characters, monetisation, 3D or freely animated environments.
