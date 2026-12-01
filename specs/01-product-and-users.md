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

### Country and culture (locale)
- Every character lives in a country, chosen in onboarding. The default is **India**; **Global** is a neutral, placeless setting.
- The country shapes the whole life, not just labels: currency (₹ for India), cities, names, how people commute (metro, auto, scooty), what and where they eat (chai, tiffin, a darshini lunch), festivals, and the dilemmas themselves (family expectations, an onsite offer abroad, a flat deposit, a monsoon ride).
- A country is a **locale pack**: data plus a short prompt hook. The keyless demo ships hand-written India and Global packs. With a real model, any country works through the prompt hook even without a hand-written pack.
- The locale is fixed for a life. A new life can pick a different one.
- New characters and the demo's Quick start lives default to India. Quick start has a toggle so a tester can pick India or Global.

### The first morning
- A new life begins **awake at 07:30 on day 1**, never asleep at midnight. The first thought is a greeting, and the first crossroads arrives within the first two game hours and is never a high-risk one.

### Crossroads pacing
- **One major crossroads a day.** Mornings and evenings in turn.
- **No repeats inside a week.** A dilemma the character has faced, with the player or alone, does not come back for at least five game days. Each India career has seven of its own, so a month away sees all of them.

### Bonds
- How close the character is to each person is told as one of five **bond tiers**, never as a number or a meter: **Estranged**, **Tense**, **Acquaintance**, **Close Friend**, **Confidant**.
- A bond moves through crossroads (the player's or the character's own), life events and time. Nudges never move it. Time only heals: a strained bond eases by a point a month, as far as civil.
- Crossing into a new tier, up or down, is a moment: it is written in the diary, appears in the Catch-Up Card, and the ripple after a choice names the new tier.
- **A Confidant steps in.** If the character has a Confidant outside the family when the debt crossroads comes, the "advance from work" option becomes that friend's interest-free loan.
- The **People** tab in the Diary drawer lists everyone the character knows: portrait, role, tier and one line on how things stand.

### Want and Fear
- Each character has exactly **one Want** and **one Fear** at a time, shown as two lines in the Diary drawer header. Nothing about them appears on the stage.
- They are concrete and checkable: "Save ₹40,000", "Reach Close Friend with Tanvi", "Keep Energy above 30 for 3 days"; "Fall into debt", "Become Tense with Raghav", "Hit Exhausted twice in a week".
- **A Want fulfilled** lifts the mood, leaves the character Inspired for a day, is written up as a highlight, and a new Want of a different kind takes its place.
- **A Fear come true** is a mild, recoverable dip in mood, written up the same way, and a new Fear takes its place. It never ends a life or locks anything.
- They are not a to-do list. There is never more than one of each, and nothing is lost by ignoring them.

### Keepsakes
- Big moments leave an object in the character's room, for good: a **framed photo** with each friend or colleague who becomes a Confidant, a **brass planter** from family who do, a **reading lamp** when savings pass ₹1,00,000, an **award** after a first full year in the job (or straight away for a life that starts later), a **lucky coin jar** after coming back from debt, and a **stack of journals** after three Wants fulfilled.
- They stand on one shelf in the bedroom and the living room. **Six are on show**; when a seventh arrives the oldest makes way, so the room never clutters. All of them are remembered.
- Tapping a keepsake says what it is and the day and reason it arrived. Each arrival is a diary highlight and a catch-up item.
- The obituary lists what they kept.

### Traits
- Who the character becomes is earned from behaviour, the player's and their own, never picked from a menu. Four patterns are watched quietly:
  - **Night Owl**: up and deciding things after ten at night.
  - **Frugal Hustler**: taking the option that pays, or hitting a savings target.
  - **People First**: choosing the person over the plan.
  - **Workaholic**: working while running on empty.
- When a pattern has shown **three times**, the trait is offered in the **Mind** tab of the Diary drawer. The player says "That's them" or "Not them". Accepted, it is permanent; declined, it is never offered again.
- A life holds **three traits at most**. Each does exactly one thing: evenings cost half the energy; fares and meals out cost a quarter less; time with people lifts mood half as much again; work no longer wears mood down. Each also colours an occasional idle thought.
- Traits are in the obituary ("Known as: Night Owl, People First").

### Need nudges
- Between crossroads the player can still do something. A need ring that has dipped **below 60** offers a nudge when tapped: one small thing to do right now ("Grab chai and a snack", "Text a friend", "Take a 20-minute power nap"), with what it costs and what it gives.
- One tap does it. The same need cannot be nudged again for four game hours, and not while the character is asleep. A nudge that costs money is swapped for a free one when there is none.

### A life runs continuously
- A real life cannot be paused. The clock runs whether or not the player is watching, which is the point of the game: decisions expire, days pass, the character gets on with it, and the Catch-Up Card tells the player what they missed.
- Pause and resume exist only as tester controls. They appear inside the Dev popover (development builds and demo servers) next to the time skips, and the server refuses them everywhere else.

### Money
- The balance at the top of the screen is alive. Ordinary days cost money: a fare each way (₹60-150 in India), a chai or a coffee out (₹50-180), a dinner or a night out (₹250), the shopping. Home is free: sleeping, a meal cooked at home, an evening in.
- Work does not pay by the hour. Every **30 game days** (12 real hours) is **payday**: the month's pay or allowance comes in and the rent and bills go out, with one line in the diary. In India: Student ₹5,000 allowance and ₹2,500 hostel and mess fees; Teacher ₹25,000 and ₹8,000; Designer and Site engineer ₹30,000 and ₹10,000; Scientist ₹35,000 and ₹11,000; Doctor ₹45,000 and ₹14,000. Later in life pay is higher and so is the rent, up to ₹20,000. Global uses the same amounts divided by 25, in dollars.
- **Debt.** At zero or below, the character stops paying: they walk instead of taking the fare and go without the meal out, and mood, energy and hunger suffer for it. After two days in a row like that, the day's crossroads is **the call from home**: take the loan, ask work for an advance, or tough it out. Left alone, they take the loan.
- **Retirement.** From 60 the monthly pay is a pension (₹12,000-18,000 in India) against bills and medicines of about the same or a little more, so savings drift down instead of piling up.
- **Low cash.** Under ₹1,500 (or $150) the money pill turns amber, and red at zero or below. The character starts thinking about it ("Counting every rupee until payday...").
- Every change in the balance shows as a small green or red amount under the money pill, so a fare, a payday or a choice is felt straight away.

### Ending a life early
- A player can end the current life at any time and start again. **Start new life** sits quietly in the header of the Diary drawer and asks first: "End this life early and start fresh? Your current character's story will end here."
- The life is not deleted. It is marked **abandoned**, stops running, and is no longer the player's active character, so a new one can be created straight away.
- Testers have a one-tap **New life** button in the Dev popover that does the same without the question.

### Starter profession
- Every life starts with a **profession**, chosen in onboarding from six cards: **Student, Teacher, Doctor, Scientist, Site engineer (construction), Designer**. The default is Designer. Each card shows an icon, what the days are like, the monthly pay and the starting age and balance.
- The profession shapes the start of the life: the starting age and bank balance (a student starts at 19 on a small allowance; the others at 22-25 with a first salary behind them), the workplace, the daily routine, what the character thinks about, and the dilemmas that come up.
- It is a starting point, not a cage. As the character ages the story moves on to the shared mid-life and late-life arcs, keeping the profession's own job titles.
- Every ready-made life is a different person: the name, gender and look change with the profession as well as the stage of life (in India the 22-ish designer is Ananya, the teacher Meera, the doctor Aarav, the student Kavya).
- Quick start has a **Female / Male** toggle, so any profession and stage can be played as either; the name and the look follow.
- Quick start has the same choice as six compact buttons. The "22" life starts at the profession's own age; the later-life presets keep their ages.
- A re-roll keeps the profession and writes a different post in it.

### Status effects
- Big moments leave a visible mark for a while. After a major decision the character may carry one status effect for 1–2 game days: **bandaged** (hurt), **exhausted**, **inspired**, or **heartbroken**.
- An effect changes how the character looks, moves and thinks, so the player can see the consequence of a choice at a glance without opening the diary.
- **Exhausted** also appears on its own whenever energy is very low, and clears once the character has rested.
- Effects are presentational in this version: they do not change the simulation's numbers beyond what the decision itself did.

### Catching up
- Life does not wait. If a crossroads expires while the player is away, the character decides alone, and that choice has the same kind of consequences as a player's choice: needs, money, relationships, and possibly a status effect.
- On return, a **Catch-Up Card** appears over the world before anything else. For each thing missed it shows what happened, what the character chose on their own, and the visible impact on their life and relationships. Major life events that happened unobserved (an illness, a windfall, a milestone birthday) are listed too.
- The card is dismissible in one tap and never blocks the world for long. After a long absence it also carries the "While You Were Away" summary, so there is one card, not two.
- Missed moments stay available from the notification bell until dismissed.

### Notifications
- Two moments are worth interrupting someone for: **a crossroads has opened** (urgent, it will expire), and **they acted on their own** (a crossroads expired unanswered). Tapping the first opens the choice; tapping the second opens the Catch-Up Card.
- In the full version these are push notifications. In the demo they appear in an in-app bell with a badge, so the whole flow can be tested in a browser.

### Mortality
- Every life ends. Not every character reaches old age.
- Causes of death: old age, poor health or neglect (sustained low needs), risky player decisions, or dramatic storyline events (accident, illness).
- **Content-safety rule:** deaths are always storyline, accident, or health based. Self-harm and suicide are never generated, depicted, or implied as a cause, option, or outcome.
- Death triggers a final **Life Obituary & Highlights** screen, then the choice to start a new character or a **legacy descendant** who inherits part of the story.

### Scope
- One active character per user in the MVP. Deceased characters remain viewable as read-only history.

## User flows

1. **Onboarding:** pick a country (India by default), answer 6–8 personality setup categories, see the generated life story and portrait, re-roll up to 2 times, confirm. The simulation starts on confirm.
2. **Check-in (core loop):** open the app and land in the character's world: a full-screen living scene showing what they are doing, where, and with whom. Name, age, time and money float at the top; five small need rings sit at the bottom. The diary is one swipe up. The player answers any crossroads inside the scene and may send a nudge.
3. **Return after absence:** the Catch-Up Card shows what was missed: decisions the character made alone and their impact, major events, and after a long absence a "While You Were Away" summary of 3–5 highlights.
4. **Crossroads:** the person involved walks into the scene and speaks; the player taps them, picks one of 2–3 choice cards before the countdown runs out, and watches the outcome happen: the character reacts, a ripple pill summarises what changed (needs, money, relationships, any status effect), and the moment is written to the diary. A push notification announces important decisions when the app is closed.
5. **End of life:** obituary and highlights screen, then start new or legacy descendant.
6. **Account:** delete character, delete account, notification settings. There is no pause: see "A life runs continuously".

## Engagement and retention

The original concern: checking in is appealing but sessions are short. Approved levers:

- Crossroads with expiry give a reason to return and a sense of ownership.
- Mortality makes neglect and risky choices matter.
- "While You Were Away" recap rewards returning instead of punishing absence.
- Long story arcs (career, relationships, health) that develop over real days.
- Obituary and highlights are shareable; legacy descendants give replay value.
- The world is the screen: a living stage instead of a dashboard, so a ten-second glance is rewarding on its own.
- Consequences are visible: status effects and the ripple pill make each choice feel like it landed.
- The life feels local: a player in India sees rupees, a metro commute and a call from Amma, not a generic city.

Notifications are capped (see 02) so the fast game clock does not produce spam.

## Out of scope for MVP

Multiple simultaneous characters, social features between users' characters, monetisation, 3D or freely animated environments.
