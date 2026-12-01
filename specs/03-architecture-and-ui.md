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

### Locale packs
- A pack is plain data in the shared package: country name, currency, money scale, cities, name pools, commute and meal vocabulary, onboarding options, scene dressing, and a prompt hook (a few sentences telling the model how life in that country differs).
- The keyless provider has one hand-written story pack per locale (India and Global), each with its own cast, days, crossroads, recap and obituary text.
- With a real model, the gateway adds the character's locale and prompt hook to every contract input. An unknown locale code still works: the hook is built from the country name.
- The engine multiplies money earned and spent by the pack's money scale, so amounts are believable in the local currency.

### Status effects
- A decision's outcome may name one effect and its length (1–2 game days). If it names none, the server derives one from the outcome: a large health loss gives bandaged, a large energy loss exhausted, a large mood gain inspired, a large fall in a partner's or friend's affinity heartbroken.
- Active effects are stored with the simulation state and pruned as time advances. A new effect replaces the current one.
- Exhausted is also reported whenever energy is below 20, without being stored.

### Notifications
- The server keeps a queue of `NotificationEvent` rows (see 02). Two triggers write to it:
  1. **Crossroads opened:** written when a day plan is created, one per decision, due at the game minute the decision opens.
  2. **Acted on their own:** written when the engine resolves an expired decision, carrying what was chosen and its impact. Major unobserved life events are queued the same way.
- Delivery is behind one `PushSender` interface. The demo ships a sender that only records the event; a real sender (Expo push, FCM or APNs) plugs in without touching the triggers. Devices register a token with `POST /devices/push-token`.
- Because nothing runs while nobody is looking, a real sender needs a scheduled sweep that advances characters with a registered token and sends what has come due. That sweep is the only always-on piece the full version adds; it is not part of the demo.
- Capped per user per real day and silenced during quiet hours.
- The app reads the same queue: unread events arrive with `/now`, and are marked read when dismissed.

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
- **Status effect layers:** the avatar takes one extra layer set per effect (see "Avatar status effects").
- **Visitors:** people from the story appear as avatars built from the same layers, with looks derived from their name, so no per-person art is needed.
- **Locale dressing:** a scene keeps its `sceneKey`; the locale pack swaps its label and props (a tram becomes a metro and an auto, a cafe becomes a chai stall).

Inspiration: text-led life sims for the journal, virtual-pet and idle games for the check-in loop, and real-time town sims for the feeling that life continues without you.

### Visual language
- **Type:** Baloo 2 for names, numbers and buttons (a rounded display face designed for Indian scripts and Latin together); Inter for reading text. Numbers use tabular figures.
- **Colour:** deep indigo ink for chrome and text; peacock teal for anything tappable; marigold for money and highlights; a cool off-white for the diary and sheets. Good, warning and danger colours are reserved for needs and risk and are never used as decoration.
- **Depth:** the scene is flat and painterly; interface pieces sit above it as dark glass (HUD pills) or raised paper (cards) with a soft shadow. Choice cards have a visible lower lip that compresses when pressed.
- **Art:** scene props, need icons and avatar details are drawn as vectors in one consistent style. Emoji are not used as art.

### Design principles for the live screen
- **The world is the interface.** The scene fills the screen; information floats on it or sits in a thin tray. No stacked cards, no page scroll.
- **Glanceable in two seconds.** Who, where, when, how they are: readable without touching anything.
- **Thumb zone.** Everything tappable sits in the lower half; the top is display only (the bell is its one control).
- **One thing at a time.** A crossroads takes over the stage; the diary covers it. They never compete.
- **Show consequences.** A choice changes the character on screen before it changes a number.
- **Touch targets** are at least 44 px; text on the scene always sits on a scrim or pill for contrast.

### Live screen layout
The screen does not scroll. Sizes are for a 360–412 px wide phone; percentages are of the visible viewport.

| Zone | Size | Contents |
|---|---|---|
| **Stage** | top to about 78% of the height, edge to edge | The scene: sky or room, props, ambient particles, the avatar (about 170 px tall, standing a little left of centre), visitors, thought bubble |
| **Top HUD** (floats on the stage) | one row, 44 px, inside the safe area | Left: name, with age and the game clock beneath it (`22 · Day 2 · 02:30`) and a status chip when an effect is active. Right: money pill in the locale's currency, then a round pause button |
| **Caption chip** (floats, bottom-left of the stage) | one line | What they are doing and where: `Sketchbook on the sofa · home` |
| **Need rings** | a row of five, 48 px each, overlapping the stage's bottom edge | Energy, hunger, mood, health, social. Each is an icon inside a ring that fills clockwise and takes the need's colour (green, amber below 45, red below 20; a red ring pulses). Tapping a ring shows its name and number for two seconds |
| **Diary handle** | bottom 56 px | A grab bar and the latest diary line. Tap or swipe up to open the drawer |
| **Dev pill** | 40 px, floating above the diary handle on the right | Only on development builds and demo servers. See "Dev pill" |

The scene's lower fifth is a soft dark gradient so the caption and rings stay readable over any scene.

### Diary drawer
- Slides up over the stage to 86% of the height, with the stage dimmed behind it. Swipe down, tap the dim area, or tap the handle to close.
- Contents: the journal grouped by game day, newest first, with the same entries as before. Two filter chips at the top: **All** and **Highlights** (decisions, notable events, deaths).
- Loads the first page when opened, not on every refresh, and loads earlier pages on scroll.
- The drawer is the only scrolling surface on the live screen.

### In-world crossroads
A decision is played out on the stage, in four beats:

1. **Arrival.** The person involved walks in from the right and stops beside the character, with a name tag and a speech bubble holding their line (for example Priya: "I've borrowed a van. Gull Point, dawn. You in?"). If nobody is involved, a phone or a letter appears on the stage instead. A countdown ring wraps a **Decide** chip on the bubble; a high-risk decision adds a red warning mark.
2. **Choice.** Tapping the visitor, the bubble or the chip dims the scene slightly and raises the choice tray from the bottom, over the rings: the full prompt on a panel, a countdown bar draining across the top, and 2–3 choice cards stacked full width. Each card has the option's label, its hint, and a coloured edge for risk (green low, amber some, red high). A high-risk card also carries a warning line. Cards press down when touched. **Later** lowers the tray; the visitor waits until the decision expires.
3. **Outcome.** The other cards drop away. The chosen card turns into the outcome text, the character reacts (a hop, a slump, or a stagger), and the visitor reacts and leaves.
4. **Ripple.** A ripple pill drops from the top HUD and stays for six seconds: the changed needs and money, the people whose feelings changed, and any status effect (`−28 Health · −10 Mood · Priya +4 · Bandaged 2 days`). The rings animate to their new values with floating `+`/`−` badges. Tapping the pill opens the diary at that entry.

If the decision expires while the tray is open, the tray closes with "They decided alone" and the same ripple plays for the default option. A fatal outcome drains the colour from the stage and fades to the obituary.

### Avatar status effects
One effect is shown at a time (the most recent). Each changes the sprite, its motion and its thoughts, and shows a chip in the HUD with the time left (`Bandaged · 1d 14h`).

| Effect | Sprite | Motion | Thought bubbles |
|---|---|---|---|
| **Bandaged** | a bandage across the forehead and one arm in a sling | slower breathing, a wince every few seconds, no hop when tapped | pain and regret lines; "ow" when tapped |
| **Exhausted** | half-closed eyelids, shadows under the eyes, shoulders dropped | slumped posture, slow blink, a yawn, small "z" puffs | tired lines replace half of the usual ones |
| **Inspired** | bright wide eyes, a small smile | a light bounce, sparkles rising around the head | idea and energy lines; a lightbulb on new thoughts |
| **Heartbroken** | downturned mouth, a tear, the outfit colours muted | head lowered, slow sway, a small rain cloud overhead | wistful lines; the bubble is grey |

### Starter professions on the client
- **Profession cards.** Onboarding shows six cards in a two-column grid, each with an icon, the vibe line, the monthly pay and "Starts at N with X". Quick start shows the same six as compact icon buttons with one line of detail for the selected one.
- **Workplace art.** The generic work scene is replaced by the profession's own: classroom (blackboard, desks), hospital ward (bed, drip stand), research lab (bench with glassware), construction site (scaffold, mixer, cones, open sky). The student studies in the campus library; the designer keeps the studio.
- **Work gear.** During `work` and `study` blocks only, the avatar wears a small cue: a backpack (student), a lanyard and ID card (teacher), a white coat and stethoscope (doctor), a lab coat with pens (scientist), a yellow hard hat (construction), headphones (designer). It comes off at home.

### Diary drawer: Want, Fear and People
- **Header.** Under the title, two single lines: a star and "Wants <text>", a warning mark and "Fears <text>". Each is one line, truncated if long.
- **Tabs.** A segmented **Diary | People · N** toggle sits under them. Diary is the existing list and its Everything / Highlights filter. The stage is not touched.
- **People.** One card per person, closest first, strained bonds at the bottom: a round vector portrait, the name, the role line ("Colleague · Kaveri Design Studio", "Family", or a phrase from their description), a **tier pill**, and one line on how things stand.
- **Tier pills** run cold to warm: Estranged (red), Tense (amber), Acquaintance (grey), Close Friend (green), Confidant (teal, filled). The word is always shown, so colour is never the only signal. No numbers, no bars.
- **Ripple chips** after a choice add the tier when a bond crossed one: "Tanvi +3 · Confidant".

### Keepsake shelf
- In the bedroom and the living room a single wooden shelf runs along the wall to the right of the window, with **six slots**. Keepsakes stand on it in the order they arrived; only the newest six are shown. Nothing is added to any other scene.
- Each keepsake is a small vector object and a tap target. Tapping shows a card under the shelf for a few seconds: its name, then "Day N · <what earned it>". Tapping again puts it away.
- The shelf dims with the room at night. A crossroads bubble, when one is open, sits over it.

### Mind tab
- The drawer's toggle becomes **Diary | People · N | Mind**. A marigold dot on Mind means a trait is on offer.
- **An offer** is a highlighted card: "A pattern has shown", the trait name, how it was earned, the one thing it does, and two buttons: **Not them** and **That's them**.
- **Held traits** are cards with the name, "Since day N", the effect, and how it was earned.
- **Open places** are one dashed card, never one per slot: three dots (filled for traits held), "N of 3 traits", a heading ("No traits yet", "Two places still open", "One place still open") and a sentence on how traits are earned. It is hidden once all three are held.
- Traits add an idle thought of their own every fourth thought. Nothing else about them appears on the stage.

### Obituary
- A "What they kept" card lists traits ("Known as: ...") and every keepsake with its icon, name, day and reason.

### Scene and character polish
- **Seats.** A character who is working, eating or resting is drawn on something: an office chair indoors, a stool at a stall or cafe, an armchair for an evening in. An evening in the living room is spent sitting.
- **Scenes follow the caption.** Tea "in the staff room" is drawn in an indoor staff room (and "canteen" or "mess" in a canteen), whatever the scene key. A commute shows the vehicle the caption names first: auto, car, scooter, metro, bus, or a walk.
- **Work gear stays at work.** Lanyards, coats, hard hats and headphones are worn only for work or study blocks that are not at home.
- **Ageing.** From 40: grey at the temples, a line on the forehead and more sober clothes. From 60: silver hair, a second line and reading glasses (unless they already wear glasses).
- **Small things.** The wall clock shows the game's time. The sun stays below the HUD at midday. A letter or phone that brings a crossroads is hand-sized. The metro stands on a track.
- **Captions.** The caption is what they are doing, on up to two lines; the place is the scene label above it, so long captions are not cut off.
- **Layers.** Opening the bell dims the stage behind it, speech bubbles included. The Dev popover closes itself after a time skip.

### Need nudges on the rings
- Tapping a ring at 60 or above shows its name and value for two seconds, as before.
- Tapping a ring **below 60** opens a nudge card just above the rings: the action, what it costs and gives ("−₹40, +18 Energy, +6 Hunger"), and a **Do it** button. A second tap on the ring puts it away.
- After the tap the card closes, the changes float off the rings as badges, the money badge shows any cost, and the diary handle shows the new line. While the cooldown runs the card says how long is left; while the character sleeps it says so.

### Money on the HUD
- **Money badge.** The client compares the balance between two reads of `/now`. Any difference shows as a badge just under the money pill, green with a plus or red with a minus, in the locale's currency. It drifts down a few pixels and fades in about 2.5 seconds. This covers fares and food, payday, rent, happenings and crossroads with one rule. After a long absence it shows the net change.
- **Low cash.** When `lowCash` is true the pill is amber; at zero or below it is red. Every third thought is about money, using the currency's everyday name from the locale pack.
- **Dev popover.** A **Low cash** button sets the balance to 60% of the low-cash line.

### Starting over
- **Diary drawer.** The header has a small outlined **Start new life** button to the left of the close button (not shown on a finished life). Tapping it opens an inline confirmation in the header: the question, one line of consequence, **Keep living** and a red **End this life**. Confirming calls `POST /characters/:id/abandon` and returns to the Onboarding and Quick start screen.
- **Dev popover.** A **New life** button under Pause does the same in one tap, with no confirmation.

### No pause for players
- The HUD has no pause button: the top right holds the bell and the money pill only. A real life runs continuously.
- `Pause` / `Resume` is a full-width button inside the Dev popover, under the four time skips. While the clock is stopped the pill reads "Dev · paused" and the HUD shows a "Paused" chip.
- The server gates `/pause` and `/resume` the same way as the time skip (dev routes or `DEMO_MODE=true`) and returns 403 otherwise, so a production build cannot stop a life even by calling the API.

### A crossroads while asleep
- Nobody stands over a sleeping character. If a decision is waiting while the current activity is `sleep`, the visitor is not drawn. Instead a phone lights up beside the bed, glowing and ringing above the night tint, and the speech bubble reads "<name> is calling" with its tail pointing at the phone.
- A decision with no presenter (`self`) shows only the bubble, as before.

### Locale packs on the client
- Money is formatted with the pack's currency and grouping (`₹1,71,900` for India).
- Scene labels and props come from the pack for the same `sceneKey`.
- Onboarding option lists (values, interests, backgrounds, default name suggestions) come from the pack.
- A locale without a pack uses the Global pack's visuals and the currency supplied by the server.

### Catch-Up Card
- Appears over the stage, centred, as soon as the live screen has loaded and there is anything to catch up on: unread "acted on their own" events, major events, or a pending "While You Were Away" recap. The stage stays visible, dimmed, behind it.
- Layout, top to bottom: a small heading ("While you were away"); the recap headline and highlights when there is one; then one row per missed moment. A row for a decision shows the question in a line, **what they chose alone** as a quoted chip, the outcome sentence, and the impact as the same chips the ripple pill uses (needs, money, people, status effect). A row for an event shows its title and impact chips.
- At most five rows, newest first, with "and N more in the diary" when there are more.
- One button, **Got it**, dismisses the card and marks everything on it read. Tapping the dimmed stage does the same.

### Catch-Up Card: compact and deliberate
- **Header.** When there is a recap the kicker reads "Highlights from your last N days", where N is the window the recap actually summarises. Without one it reads "While you were away".
- **Items.** A decision made alone is three short parts: one line of situation (first sentence only), "<name> chose alone: **<choice>**", and one sentence of outcome with the change chips. Tapping the item opens the full dilemma and outcome; tapping again closes it.
- **Dismissing.** Only the **Continue** button closes the card and marks its items read. Taps on the backdrop do nothing, and there is no close button.

### Notification bell
- A bell in the top HUD, left of the money pill, with a red count badge when there are unread events. Shown when the server is in demo mode or there is at least one unread event.
- Tapping it opens a short list under the HUD. A "crossroads opened" row opens that decision's choice tray; an "acted on their own" row opens the Catch-Up Card. Rows are removed when their decision is no longer open or when dismissed.

### Dev pill
- A single small **Dev** pill, collapsed by default, replaces the full-width time-skip bar.
- Tapping it opens a compact popover above it: `+1 hr`, `+1 day`, `+1 week`, `+1 year`, and `Lives` (demo servers only). Tapping outside closes it. It remembers whether it was open.
- Shown only on development builds and when the server reports demo mode.

### Screens
1. **Onboarding:** country selector first (India selected by default, then Global), trait picker (6–8 categories, with options from the chosen locale pack), avatar builder, story preview with re-roll, confirm. On demo servers the Quick start card has its own India / Global toggle, India selected.
2. **Live:** the full-screen stage described above.
3. **Diary drawer:** the journal, opened from the live screen.
4. **Crossroads:** played on the stage, as described above. There is no separate sheet or card below the scene.
5. **Catch-Up Card:** shown on open when anything was missed, as described above. It replaces the separate "While You Were Away" screen.
6. **Life Obituary & Highlights:** portrait, cause of death, obituary text, life highlights, stats, share action, then "Start a new life" or "Continue as a descendant".
7. **Profile / settings:** life story, relationships, notifications, delete. No pause.

### Client behaviour
- The client never simulates. It fetches `/now` on open and on foreground, then advances the on-screen clock locally and refetches when the current activity block ends or every 60 seconds.
- The diary is fetched when the drawer opens and after a decision resolves, not on every refresh. The handle's latest line comes from `/now`.
- Status effects arrive in `/now` with an end time; the client hides an effect locally when its time passes.
- Animation uses React Native `Animated` and `PanResponder`. Vector art and need rings use `react-native-svg`. No gesture or sprite libraries.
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
