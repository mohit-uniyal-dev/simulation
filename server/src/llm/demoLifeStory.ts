import {
  blocksCoverDay,
  type AiOutput,
  type DecisionConsequence,
  type DecisionOption,
  type GenerateLifeStoryOutput,
  type LifeFacts,
  type PlanBlock,
  type StatDeltas,
} from "@sim/shared";
import { seededRng } from "../engine/rng";

/**
 * A complete, hand-written life for the keyless demo.
 *
 * When the server runs with the mock provider, every AI contract is answered from this
 * file: one cohesive story in three phases (finding a foothold, the climb and its cost,
 * what is left to hold), with the same four people recurring throughout.
 * Nothing here calls a model, so it is free, instant and identical on every machine.
 */

// ---------------------------------------------------------------------------
// Cast, tracks and phases
// ---------------------------------------------------------------------------

export type Phase = "early" | "mid" | "late";
export const phaseForAge = (ageYears: number): Phase => (ageYears < 35 ? "early" : ageYears < 55 ? "mid" : "late");

const MENTOR = "Daniel Okafor";
const FRIEND = "Priya Nair";
const LOVE = "Sam Rivera";
const RIVAL = "Victor Hale";
const CITY = "Harbour City";

/** A career the same story can be told through. Re-rolls pick the next one. */
interface Track {
  employer: string;
  workplace: string;
  workScene: PlanBlock["sceneKey"];
  jobs: Record<Phase, string>;
  craft: string;
  sideGig: string;
  bigJob: string;
  firstWin: string;
}

const TRACKS: Track[] = [
  {
    employer: "Northwind Studio",
    workplace: "studio",
    workScene: "office_desk_work",
    jobs: { early: "Junior designer", mid: "Design director", late: "Studio partner, three days a week" },
    craft: "design",
    sideGig: "a rush rebrand for a nightclub",
    bigJob: "the Halden account pitch",
    firstWin: "First design in a shop window on Quay Street",
  },
  {
    employer: "The Harbour Courier",
    workplace: "newsroom",
    workScene: "office_desk_work",
    jobs: { early: "Junior reporter", mid: "News editor", late: "Editor-at-large, three days a week" },
    craft: "reporting",
    sideGig: "ghost-writing a councillor's memoir chapter",
    bigJob: "the harbour-fire investigation",
    firstWin: "First front-page byline",
  },
  {
    employer: "The Copper Pot",
    workplace: "kitchen",
    workScene: "restaurant_eat",
    jobs: { early: "Line cook", mid: "Head chef", late: "Chef-patron, three days a week" },
    craft: "cooking",
    sideGig: "a private dinner for forty at a yacht club",
    bigJob: "the critics' tasting menu",
    firstWin: "First dish of their own on the specials board",
  },
];

const trackFor = (employer: string): Track => TRACKS.find((t) => t.employer === employer) ?? TRACKS[0]!;
const first = (name: string) => name.split(" ")[0]!;

// ---------------------------------------------------------------------------
// 4.1 Life story
// ---------------------------------------------------------------------------

const BACKSTORY: Record<Phase, (n: string, age: number, t: Track, interest: string, background: string) => string> = {
  early: (n, age, t, interest, background) =>
    `${n} is ${age} and three months into a one-bedroom flat above a bakery in ${CITY}, where the stairwell smells of bread by five every morning. ${background} ` +
    `The job is the reason for all of it: ${t.jobs.early.toLowerCase()} at ${t.employer}, the kind of ${t.workplace} where ${first(MENTOR)} Okafor reads everything twice and says almost nothing, and where ${first(RIVAL)} Hale, hired the same week, has already learned to stand nearest the door when praise is handed out. ` +
    `${first(FRIEND)} Nair moved here first and lives two streets away; she is the one who found the flat, and the one who turns up unannounced with a plan. ` +
    `Lunch is usually at the Blue Door Cafe, partly for the coffee and partly because of ${first(LOVE)} behind the counter, who draws small boats in the foam and has never once asked what ${n} does for a living. ` +
    `Evenings belong to ${interest.toLowerCase()} when there is any energy left. There is not much money, and there is no plan B. ${n} wants this to be the year something starts.`,
  mid: (n, age, t, interest, background) =>
    `${n} is ${age} and has been at ${t.employer} for the better part of two decades, long enough to have a title, ${t.jobs.mid.toLowerCase()}, and a chair that everyone else avoids sitting in. ${background} ` +
    `${first(MENTOR)} Okafor still comes in on Tuesdays, slower on the stairs, and still reads everything twice. ${first(RIVAL)} Hale left years ago to start a rival firm and sends a card every December that is impossible to read as either friendly or not. ` +
    `Home is a terraced house on Marsh Lane with ${first(LOVE)}, who gave up the Blue Door Cafe to teach and who has started leaving notes on the fridge that say things like 'come home earlier'. ` +
    `${first(FRIEND)} Nair is godmother to nobody and aunt to everyone, and remains the only person who can make ${n} leave work on time. ` +
    `The work is good. The hours are not. ${interest} has become something ${n} used to do. The doctor has begun asking pointed questions about sleep, and ${n} has begun to wonder what, exactly, the climbing was for.`,
  late: (n, age, t, interest, background) =>
    `${n} is ${age} and works three days a week now, which everyone agrees is sensible and which ${n} privately considers a negotiated surrender. ${background} ` +
    `The name is still on the door at ${t.employer}. ${first(MENTOR)} Okafor has been gone four years; his granddaughter has just started in the ${t.workplace} and makes every mistake ${n} made at twenty-two, with the same expression. ` +
    `${first(LOVE)} has retired from teaching and has opinions about the garden. They have been together long enough to finish each other's arguments. ` +
    `${first(FRIEND)} Nair, unrepentant at seventy, still turns up unannounced with a plan, though the plans now involve more sitting down. ${first(RIVAL)} Hale is unwell, by all accounts, and there are things that were never said. ` +
    `The knees complain on the harbour steps. ${interest} has come back, slowly, like a tide. There is time now, which was the one thing there was never enough of, and ${n} is still working out what it is for.`,
};

const NPCS: Record<Phase, GenerateLifeStoryOutput["npcs"]> = {
  early: [
    { name: MENTOR, role: "colleague", affinity: 20, summary: "Boss and reluctant mentor. Reads everything twice, praises almost nothing." },
    { name: FRIEND, role: "friend", affinity: 70, summary: "Best friend since school. Found the flat. Always has a plan." },
    { name: LOVE, role: "other", affinity: 25, summary: "Works the counter at the Blue Door Cafe. Draws boats in the coffee foam." },
    { name: RIVAL, role: "rival", affinity: -15, summary: "Hired the same week. Charming, quick, and always nearest the credit." },
  ],
  mid: [
    { name: MENTOR, role: "colleague", affinity: 55, summary: "Old boss, semi-retired. Still comes in on Tuesdays." },
    { name: FRIEND, role: "friend", affinity: 80, summary: "Best friend of thirty years. The only one who can make them leave work on time." },
    { name: LOVE, role: "partner", affinity: 65, summary: "Partner. Teacher now. Leaves notes on the fridge." },
    { name: RIVAL, role: "rival", affinity: -30, summary: "Runs the rival firm across town. Sends an unreadable card every December." },
  ],
  late: [
    { name: MENTOR, role: "colleague", affinity: 75, summary: "The late mentor. His granddaughter has just joined the firm." },
    { name: FRIEND, role: "friend", affinity: 85, summary: "Best friend of fifty years. Unrepentant." },
    { name: LOVE, role: "partner", affinity: 85, summary: "Partner of a lifetime. Retired teacher. Has opinions about the garden." },
    { name: RIVAL, role: "rival", affinity: -10, summary: "Old rival, now unwell. Things were never said." },
  ],
};

export function lifeStory(input: {
  name: string;
  startAgeYears: number;
  traits: { ambition: number; sociability: number; healthHabits: number; interests: string[]; background: string };
  variant?: number;
}): GenerateLifeStoryOutput {
  const { name, startAgeYears, traits } = input;
  const variant = input.variant ?? 0;
  const track = TRACKS[variant % TRACKS.length]!;
  const phase = phaseForAge(startAgeYears);
  const interest = traits.interests[variant % traits.interests.length] ?? "Reading";
  const ambitious = traits.ambition >= 4;

  const facts: LifeFacts = {
    occupation: track.jobs[phase],
    employer: track.employer,
    home: phase === "early" ? "A one-bedroom flat above a bakery" : "A terraced house on Marsh Lane",
    city: CITY,
    routines:
      phase === "late"
        ? ["A slow breakfast with the paper", "The harbour walk, weather permitting", `${interest} most afternoons`]
        : ["Coffee at the Blue Door Cafe", `${interest} when there is time`, "A call with Priya on the walk home"],
    goals: {
      early: [ambitious ? `Make senior at ${track.employer} before thirty` : "Build a life here that feels like their own", "Work up the nerve to ask Sam out"],
      mid: [ambitious ? "Decide whether to go it alone" : "Get the hours under control", "Be home for dinner more often than not"],
      late: ["Hand the work on to someone who will look after it", "Say what needs saying while there is time"],
    }[phase],
    fears: {
      early: ["Being found out as not good enough", "Going home with nothing to show for it"],
      mid: ["Burning out before the work is done", "Becoming someone Sam has to make allowances for"],
      late: ["Outliving the people who knew them young", "Leaving things unsaid"],
    }[phase],
  };

  return {
    backstory: BACKSTORY[phase](name, startAgeYears, track, interest, traits.background),
    facts,
    chapter: { early: "Finding a foothold", mid: "The climb and its cost", late: "What is left to hold" }[phase],
    npcs: NPCS[phase],
    initialState: {
      needs: {
        energy: phase === "mid" ? 62 : 80,
        hunger: 70,
        mood: phase === "mid" ? 58 : 70,
        health: { early: 88, mid: 76, late: 68 }[phase] + (traits.healthHabits - 3) * 3,
        social: Math.min(90, 30 + traits.sociability * 10),
      },
      money: { early: 1200, mid: 9500, late: 21000 }[phase],
    },
    routineTemplate: buildDay(DAYS[phase][0]!, track, new Map()),
    portraitPrompt: `Warm illustrated portrait of ${name}, age ${startAgeYears}, a ${track.jobs[phase].toLowerCase()} in a harbour town; soft window light, a tired but hopeful expression.`,
  };
}

// ---------------------------------------------------------------------------
// 4.2 Day plans
// ---------------------------------------------------------------------------

type Seg = [
  minutes: number,
  activityType: PlanBlock["activityType"],
  location: string,
  sceneKey: PlanBlock["sceneKey"] | "WORK",
  note?: string,
  thoughts?: string[],
  withNames?: string[],
];

/** Three distinct days per phase. `{employer}` and `{workplace}` are filled in from the career track. */
const DAYS: Record<Phase, Seg[][]> = {
  early: [
    // Deadline day
    [
      [390, "sleep", "home", "home_bedroom_sleep", "", ["…the bakery ovens are on already…"]],
      [30, "hygiene", "home", "home_bathroom_hygiene", "Cold shower, the boiler again", ["One day I'll have hot water on demand."]],
      [30, "eat", "home", "home_kitchen_eat", "Toast eaten over the sink", ["Still warm from downstairs. Perk of the flat."]],
      [60, "commute", "the 14 tram", "commute_transit", "Tram along the quay", ["Same faces. I wonder if they recognise me too."]],
      [270, "work", "{employer}", "WORK", "Morning review with Daniel", ["Daniel hasn't said a word. Is that good?", "Victor is nodding at everything again."], [MENTOR, RIVAL]],
      [45, "eat", "Blue Door Cafe", "cafe_social", "Lunch at Sam's counter", ["Sam remembered my order.", "Say something. Anything. Not about the weather."], [LOVE]],
      [285, "work", "{employer}", "WORK", "Deadline push", ["If I get this right, they'll have to notice.", "One more pass. Then one more."]],
      [45, "commute", "the 14 tram", "commute_transit", "Late tram home", ["The harbour lights look expensive from here."]],
      [60, "eat", "home", "home_kitchen_eat", "Noodles, again", ["I should learn to cook four things."]],
      [105, "leisure", "home", "home_living_leisure", "Sketchbook on the sofa", ["This is the part that's still mine."]],
      [120, "sleep", "home", "home_bedroom_sleep", "", ["…did I send that file?…"]],
    ],
    // Night out
    [
      [420, "sleep", "home", "home_bedroom_sleep", "", ["…five more minutes…"]],
      [30, "hygiene", "home", "home_bathroom_hygiene", "", ["Presentable. Roughly."]],
      [45, "eat", "home", "home_kitchen_eat", "Proper breakfast for once", ["Eggs. Look at me, a functioning adult."]],
      [45, "commute", "the 14 tram", "commute_transit", "", ["Priya's texted three times. It's eight a.m."]],
      [240, "work", "{employer}", "WORK", "Heads down in the {workplace}", ["I think I'm actually getting faster at this."], [RIVAL]],
      [60, "eat", "Blue Door Cafe", "cafe_social", "Long lunch at the Blue Door", ["Sam laughed at my joke. A real laugh."], [LOVE]],
      [210, "work", "{employer}", "WORK", "Afternoon corrections", ["Daniel wrote 'better' in the margin. Better!"], [MENTOR]],
      [45, "commute", "the 14 tram", "commute_transit", "", ["Out by six. Don't look back."]],
      [75, "exercise", "the climbing wall", "gym_workout", "Climbing wall with Priya", ["She's halfway up already. Of course she is."], [FRIEND]],
      [60, "eat", "Marco's", "restaurant_eat", "Cheap pasta at Marco's", ["Priya has a plan. Priya always has a plan."], [FRIEND]],
      [120, "socialize", "the Anchor", "bar_social", "Quiz night at the Anchor", ["We are losing badly and I don't care."], [FRIEND]],
      [90, "sleep", "home", "home_bedroom_sleep", "", ["…worth it…"]],
    ],
    // Slow day
    [
      [450, "sleep", "home", "home_bedroom_sleep", "", ["…no alarm. Bliss…"]],
      [30, "hygiene", "home", "home_bathroom_hygiene", "", ["The boiler worked. A sign."]],
      [45, "eat", "home", "home_kitchen_eat", "Pastry from downstairs", ["They gave me the broken ones for free."]],
      [45, "commute", "the 14 tram", "commute_transit", "", ["Quiet tram. Got a seat."]],
      [210, "work", "{employer}", "WORK", "A slow morning in the {workplace}", ["Nobody's panicking. It's unsettling."]],
      [60, "eat", "the quay", "park_walk", "Sandwich on the harbour wall", ["Could I really stay here? I think I could."]],
      [150, "work", "{employer}", "WORK", "Filing and small fixes", ["Dull, but it's my dull."]],
      [60, "shopping", "Quay Street market", "shop_groceries", "Market with Priya before it closes", ["She's haggling over plums. She always haggles."], [FRIEND]],
      [60, "chores", "home", "home_chores", "Laundry mountain", ["How does one person own this many socks?"]],
      [60, "eat", "home", "home_kitchen_eat", "An attempt at a real dinner", ["Edible! Definitely edible."]],
      [75, "study", "the library", "library_study", "Evening class at the library", ["Read that page three times. Got it now."]],
      [75, "leisure", "the quay", "park_walk", "Walk home the long way", ["I should call home more."]],
      [120, "sleep", "home", "home_bedroom_sleep", "", ["…good day…"]],
    ],
  ],
  mid: [
    // Director's day
    [
      [360, "sleep", "home", "home_bedroom_sleep", "", ["…the Henderson numbers…"]],
      [30, "hygiene", "home", "home_bathroom_hygiene", "", ["When did I start looking like my father?"]],
      [30, "eat", "home", "home_kitchen_eat", "Coffee standing up", ["Sam's note on the fridge: 'come home earlier'."]],
      [45, "commute", "the car", "commute_transit", "Calls from the car", ["Three calls before nine. This is the job now."]],
      [315, "work", "{employer}", "WORK", "Back-to-back reviews", ["I used to make things. Now I approve things.", "They're all waiting for me to decide."]],
      [30, "eat", "{employer}", "WORK", "Lunch at the desk", ["I can't taste this."]],
      [330, "work", "{employer}", "WORK", "The big client, all afternoon", ["Daniel would have said no to this.", "Just get it over the line."], [MENTOR]],
      [45, "commute", "the car", "commute_transit", "Drive home in the dark", ["I said six. It's half seven."]],
      [60, "eat", "home", "home_kitchen_eat", "Dinner, reheated", ["Sam waited. That's somehow worse."], [LOVE]],
      [75, "rest", "home", "home_living_leisure", "Asleep in front of the news", ["I'll just close my eyes for a second."], [LOVE]],
      [120, "sleep", "home", "home_bedroom_sleep", "", ["…tomorrow, earlier. I promise…"]],
    ],
    // Running on empty
    [
      [300, "sleep", "home", "home_bedroom_sleep", "", ["…"]],
      [60, "rest", "home", "home_bedroom_sleep", "Awake since four, staring at the ceiling", ["My heart is doing that thing again.", "Don't look at the phone. Don't."]],
      [30, "hygiene", "home", "home_bathroom_hygiene", "", ["Grey. I look grey."]],
      [20, "eat", "home", "home_kitchen_eat", "Half a banana", ["No time."]],
      [40, "commute", "the car", "commute_transit", "", ["Did I lock the door? I locked the door."]],
      [360, "work", "{employer}", "WORK", "Firefighting", ["Everything is urgent, so nothing is.", "I can't remember the last thing I enjoyed here."], [RIVAL]],
      [20, "eat", "{employer}", "WORK", "A biscuit that counts as lunch", ["The doctor said 'before something gives'."]],
      [370, "work", "{employer}", "WORK", "Still here", ["Everyone else has gone home.", "What exactly was the climbing for?"]],
      [45, "commute", "the car", "commute_transit", "", ["I should not be driving this tired."]],
      [40, "eat", "home", "home_kitchen_eat", "Toast at the counter", ["Sam's gone to bed. Fair."]],
      [55, "rest", "home", "home_living_leisure", "Sitting in the dark", ["Something has to change. Something has to."]],
      [100, "sleep", "home", "home_bedroom_sleep", "", ["…please, just sleep…"]],
    ],
    // Repair day
    [
      [420, "sleep", "home", "home_bedroom_sleep", "", ["…slept through. Actually slept through…"]],
      [60, "exercise", "Marsh Lane park", "park_walk", "A slow run round the park", ["Lungs are furious. Keep going."]],
      [30, "hygiene", "home", "home_bathroom_hygiene", "", ["Colour in my face. Look at that."]],
      [45, "eat", "home", "home_kitchen_eat", "Breakfast at the table, with Sam", ["We talked for twenty minutes. About nothing. It was lovely."], [LOVE]],
      [45, "commute", "the 14 tram", "commute_transit", "Took the tram for old times' sake", ["I'd forgotten the view from here."]],
      [240, "work", "{employer}", "WORK", "A morning of actual {workplace} work", ["Oh. I remember why I'm good at this."], [MENTOR]],
      [60, "eat", "Blue Door Cafe", "cafe_social", "Lunch with Priya", ["She says I look less dead. High praise."], [FRIEND]],
      [60, "shopping", "Quay Street market", "shop_groceries", "Market for tonight", ["Sam likes the good tomatoes. Get the good tomatoes."]],
      [60, "chores", "home", "home_chores", "Fixing the back gate", ["Two years I've been meaning to do this."]],
      [90, "eat", "home", "home_kitchen_eat", "Cooking together", ["We used to do this every Sunday."], [LOVE]],
      [120, "socialize", "home", "home_living_leisure", "A long evening on the sofa", ["Phone's in the other room. Leave it there."], [LOVE]],
      [90, "leisure", "home", "home_living_leisure", "The old sketchbook, out of its drawer", ["Still mine. After all this, still mine."]],
      [120, "sleep", "home", "home_bedroom_sleep", "", ["…more days like this…"]],
    ],
  ],
  late: [
    // A three-day week
    [
      [420, "sleep", "home", "home_bedroom_sleep", "", ["…the gulls are up before me, as usual…"]],
      [45, "hygiene", "home", "home_bathroom_hygiene", "", ["Everything takes ten minutes longer now."]],
      [60, "eat", "home", "home_kitchen_eat", "Slow breakfast with the paper", ["Sam's read the crossword clues aloud again."], [LOVE]],
      [45, "commute", "the 14 tram", "commute_transit", "The tram, with a seat offered", ["When did people start offering me the seat?"]],
      [210, "work", "{employer}", "WORK", "An hour with the new one, then the post", ["She makes every mistake I made. Good.", "Daniel would have liked her."]],
      [75, "eat", "Blue Door Cafe", "cafe_social", "Lunch at the Blue Door", ["New owners. They kept the boats in the foam."]],
      [90, "leisure", "the harbour wall", "park_walk", "The harbour walk", ["Knees say no. View says yes."]],
      [90, "rest", "home", "home_living_leisure", "A nap that was not planned", ["Just resting my eyes."]],
      [45, "chores", "home", "home_chores", "Watering what Sam planted", ["I'm told these are not weeds."]],
      [75, "eat", "home", "home_kitchen_eat", "Supper for two", ["Forty years and still arguing about salt."], [LOVE]],
      [135, "leisure", "home", "home_living_leisure", "The radio, and Sam's feet in my lap", ["This. This was the point all along."], [LOVE]],
      [150, "sleep", "home", "home_bedroom_sleep", "", ["…a good day. An ordinary, good day…"]],
    ],
    // Clinic day
    [
      [435, "sleep", "home", "home_bedroom_sleep", "", ["…"]],
      [45, "hygiene", "home", "home_bathroom_hygiene", "", ["Pills first. Blue, white, the small pink one."]],
      [60, "eat", "home", "home_kitchen_eat", "Porridge, as instructed", ["I miss bacon."]],
      [60, "commute", "the 9 bus", "commute_transit", "Bus to Marsh Lane clinic", ["I know every poster in that waiting room."]],
      [120, "rest", "Marsh Lane clinic", "library_study", "The waiting room, then the cardiologist", ["She says 'at your age' a lot.", "Tell me straight. I can take it."]],
      [60, "shopping", "the chemist", "shop_groceries", "Prescriptions and a newspaper", ["I am keeping this chemist in business."]],
      [75, "eat", "Blue Door Cafe", "cafe_social", "Tea and something I'm not meant to have", ["One slice of cake won't be what gets me."]],
      [45, "commute", "the 9 bus", "commute_transit", "", ["Home. Quietly."]],
      [90, "rest", "home", "home_living_leisure", "Feet up, by order", ["Being looked after is harder than looking after."], [LOVE]],
      [60, "chores", "home", "home_chores", "Sorting the old boxes", ["My first pay slip. I kept my first pay slip."]],
      [75, "eat", "home", "home_kitchen_eat", "Soup", ["Sam made the good soup. I must have looked worried."], [LOVE]],
      [165, "leisure", "home", "home_living_leisure", "Old photographs", ["Look at us. We had no idea."], [LOVE]],
      [150, "sleep", "home", "home_bedroom_sleep", "", ["…not yet. Not just yet…"]],
    ],
    // Old friends
    [
      [450, "sleep", "home", "home_bedroom_sleep", "", ["…"]],
      [45, "hygiene", "home", "home_bathroom_hygiene", "", ["Best shirt. Priya notices."]],
      [60, "eat", "home", "home_kitchen_eat", "Breakfast in the garden", ["Sam was right about the garden. Don't tell Sam."], [LOVE]],
      [105, "leisure", "Gull Point path", "park_walk", "A slow walk with Priya", ["She still walks ahead and waits. Fifty years of that."], [FRIEND]],
      [120, "socialize", "Blue Door Cafe", "cafe_social", "Two hours over one pot of tea", ["She has a plan. At seventy. Of course she does."], [FRIEND]],
      [75, "eat", "home", "home_kitchen_eat", "Late lunch", ["I laughed so much my ribs hurt."]],
      [105, "rest", "home", "home_living_leisure", "A proper afternoon sleep", ["No guilt. None at all."]],
      [90, "study", "the library", "library_study", "The paper, cover to cover", ["Somebody I knew is in the obituaries again."]],
      [45, "chores", "home", "home_chores", "Letters that need answering", ["I should write to Victor. I should."]],
      [105, "eat", "Marco's", "restaurant_eat", "Dinner at Marco's with Sam", ["Same table as our first proper date."], [LOVE]],
      [90, "leisure", "home", "home_living_leisure", "A nightcap by the window", ["Harbour lights. Still look expensive."], [LOVE]],
      [150, "sleep", "home", "home_bedroom_sleep", "", ["…lucky. I have been lucky…"]],
    ],
  ],
};

function buildDay(segs: Seg[], track: Track, npcIds: Map<string, string>): PlanBlock[] {
  const fill = (s: string) => s.replaceAll("{employer}", track.employer).replaceAll("{workplace}", track.workplace);
  let cursor = 0;
  return segs.map(([minutes, activityType, location, sceneKey, note = "", thoughts = [], withNames = []]) => {
    const block: PlanBlock = {
      startMin: cursor,
      endMin: cursor + minutes,
      activityType,
      location: fill(location),
      sceneKey: sceneKey === "WORK" ? track.workScene : sceneKey,
      withNpcIds: withNames.map((n) => npcIds.get(n)).filter((id): id is string => Boolean(id)),
      note: fill(note),
      thoughts,
    };
    cursor += minutes;
    return block;
  });
}

// Fail fast at startup if an authored day does not add up to 24 hours.
for (const [phase, days] of Object.entries(DAYS)) {
  days.forEach((segs, i) => {
    if (!blocksCoverDay(buildDay(segs, TRACKS[0]!, new Map()))) {
      throw new Error(`demoLifeStory: ${phase} day ${i} does not cover 0-1440 minutes`);
    }
  });
}

const NOTABLE: Record<Phase, { title: (t: Track) => string; importance: number; statDeltas: StatDeltas }[]> = {
  early: [
    { title: () => "Daniel circled one line and wrote 'this' beside it", importance: 3, statDeltas: { mood: 8 } },
    { title: () => "The rent went up again", importance: 2, statDeltas: { money: -120, mood: -4 } },
    { title: () => "Sam drew a small boat in the coffee foam", importance: 2, statDeltas: { mood: 6, social: 4 } },
    { title: () => "Victor presented the idea as his own", importance: 3, statDeltas: { mood: -9 } },
    { title: (t) => t.firstWin, importance: 3, statDeltas: { mood: 12 } },
  ],
  mid: [
    { title: () => "Named in the industry annual", importance: 3, statDeltas: { mood: 8, money: 300 } },
    { title: () => "Fell asleep at the desk and woke at three in the morning", importance: 2, statDeltas: { energy: -12, health: -4 } },
    { title: () => "A note on the fridge: 'come home earlier'", importance: 2, statDeltas: { mood: -6 } },
    { title: () => "Priya's birthday: danced until the lights came on", importance: 3, statDeltas: { social: 16, mood: 9, energy: -8 } },
    { title: () => "The boiler died in January", importance: 2, statDeltas: { money: -700, mood: -3 } },
  ],
  late: [
    { title: () => "A former junior wrote to say thank you", importance: 3, statDeltas: { mood: 11 } },
    { title: () => "The knees objected to the harbour steps", importance: 2, statDeltas: { health: -4 } },
    { title: () => "Sam fell asleep mid-sentence, smiling", importance: 2, statDeltas: { mood: 6 } },
    { title: () => "Found the sketchbook from the first flat", importance: 3, statDeltas: { mood: 8 } },
    { title: () => "Another funeral this month", importance: 2, statDeltas: { mood: -8, social: 4 } },
  ],
};

export function dayPlan(input: {
  name?: string;
  facts: { employer: string };
  ageYears: number;
  simDay: number;
  npcs: { id: string; name: string }[];
}): AiOutput<"GenerateDayPlan"> {
  const { simDay } = input;
  const name = input.name || "them";
  const phase = phaseForAge(input.ageYears);
  const track = trackFor(input.facts.employer);
  const npcIds = new Map(input.npcs.map((n) => [n.name, n.id]));
  const days = DAYS[phase];
  const crossroads = CROSSROADS[phase];
  const notable = NOTABLE[phase];
  const event = notable[simDay % notable.length]!;

  const asPlanned = (c: Crossroad, atMin: number) => ({
    atMin,
    expiresAfterMin: c.expiresAfterMin,
    prompt: c.prompt(name, track),
    options: c.options,
    defaultOptionId: c.defaultOptionId,
  });

  return {
    blocks: buildDay(days[simDay % days.length]!, track, npcIds),
    notableEvents: [{ atMin: 800 + (simDay % 4) * 45, title: event.title(track), importance: event.importance, statDeltas: event.statDeltas }],
    decisions: [
      asPlanned(crossroads[simDay % crossroads.length]!, 600),
      asPlanned(crossroads[(simDay + 1) % crossroads.length]!, 1110),
    ],
  };
}

// ---------------------------------------------------------------------------
// Crossroads and their consequences (4.4)
// ---------------------------------------------------------------------------

interface Outcome {
  narrative: (n: string) => string;
  statDeltas: StatDeltas;
  /** Affinity changes by NPC name. */
  people?: Record<string, number>;
  facts?: (n: string) => Partial<LifeFacts>;
  healthRisk?: number;
}

/** A gamble: usually `good`, sometimes `bad`, and for high-risk options occasionally fatal. */
interface Gamble {
  good: Outcome;
  bad: Outcome;
  badChance: number;
  fatalChance?: number;
  fatalNarrative?: (n: string) => string;
}

interface Crossroad {
  prompt: (n: string, t: Track) => string;
  expiresAfterMin: number;
  options: DecisionOption[];
  defaultOptionId: string;
  outcomes: Record<string, Outcome | Gamble>;
}

const CROSSROADS: Record<Phase, Crossroad[]> = {
  early: [
    {
      prompt: (n, t) => `Victor is quietly shopping a side job around the ${t.workplace}: ${t.sideGig}, cash in hand, due Friday. He 'can't fit it in' and offers it to ${n} with a smile that could mean anything.`,
      expiresAfterMin: 360,
      options: [
        { id: "a", label: "Take the side job", risk: "medium", hint: "Good money, a brutal week" },
        { id: "b", label: "Pass on it", risk: "low", hint: "Keep the evenings" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          narrative: (n) => `${n} took it, and worked until two every night that week on cold noodles and stubbornness. The client paid in an envelope and asked for a card. Victor looked, for once, slightly put out.`,
          statDeltas: { money: 380, energy: -18, mood: 5 },
          people: { [RIVAL]: -4 },
        },
        b: {
          narrative: (n) => `${n} said no thanks. Victor shrugged and gave it to someone else, and the evenings stayed quiet and unpaid and ${n}'s own.`,
          statDeltas: { mood: 3, energy: 5 },
        },
      },
    },
    {
      prompt: (n) => `Priya has borrowed a van. The plan: drive to Gull Point tonight and jump the sea cliffs at dawn, 'before we get old and sensible'. She is already holding ${n}'s coat.`,
      expiresAfterMin: 300,
      options: [
        { id: "a", label: "Jump with her", risk: "high", hint: "A dawn to remember, and a real danger" },
        { id: "b", label: "Go, but stay on the rocks", risk: "low", hint: "Hold the towels, keep the friendship" },
        { id: "c", label: "Stay home", risk: "low", hint: "A full night's sleep" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `The water at dawn was the coldest thing ${n} had ever felt and the fall lasted a year. They surfaced screaming with laughter. Priya says it is the best thing either of them has ever done, and for once she may be right.`,
            statDeltas: { mood: 22, social: 15, energy: -12 },
            people: { [FRIEND]: 12 },
          },
          bad: {
            narrative: (n) => `${n} mistimed the swell. The rocks took the skin off one side and cracked two ribs, and Priya drove to the hospital in silence with both hands white on the wheel.`,
            statDeltas: { health: -28, mood: -10, energy: -15 },
            people: { [FRIEND]: 4 },
            healthRisk: 0.08,
          },
          badChance: 0.4,
          fatalChance: 0.08,
          fatalNarrative: (n) => `${n} jumped a second after Priya, into a swell that had already turned. The sea at Gull Point does not give second chances. Priya was still calling the name when the lifeboat came.`,
        },
        b: {
          narrative: (n) => `${n} went, and sat on the rocks with the flask while Priya threw herself off a cliff, twice. They watched the sun come up wrapped in the same blanket. It was enough.`,
          statDeltas: { social: 12, mood: 8, energy: -6 },
          people: { [FRIEND]: 6 },
        },
        c: {
          narrative: (n) => `${n} stayed in. Priya sent a photograph at dawn, mid-air and grinning, and no message with it.`,
          statDeltas: { energy: 8, social: -6, mood: -3 },
          people: { [FRIEND]: -4 },
        },
      },
    },
    {
      prompt: (n, t) => `Daniel wants ${n} to present ${t.bigJob} alone on Thursday. He says it is a compliment. It feels like a trap door.`,
      expiresAfterMin: 420,
      options: [
        { id: "a", label: "Do it alone", risk: "medium", hint: "Sink or swim, in front of everyone" },
        { id: "b", label: "Ask to share it with Daniel", risk: "low", hint: "Safer, and smaller" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `${n}'s voice shook for the first minute and then stopped shaking. The room said yes. Daniel said nothing at all until the lift, and then: 'That was yours. Well done.'`,
            statDeltas: { mood: 16, money: 250, energy: -10 },
            people: { [MENTOR]: 12, [RIVAL]: -6 },
          },
          bad: {
            narrative: (n) => `${n} lost the thread on the third page and never got it back. Daniel stepped in, smoothly, which was worse. Victor brought over a coffee afterwards, which was worse still.`,
            statDeltas: { mood: -14, energy: -10 },
            people: { [MENTOR]: -3 },
          },
          badChance: 0.35,
        },
        b: {
          narrative: (n) => `${n} asked to share it. Daniel nodded, did most of the talking, and afterwards said, not unkindly, 'Next time you won't ask.'`,
          statDeltas: { mood: 3, energy: -4 },
          people: { [MENTOR]: 3 },
        },
      },
    },
    {
      prompt: (n) => `Sam slides a napkin across the counter with a time, a place and 'no pressure' written on it. It is the same night as the launch party everyone at work is expected at, ${n} included.`,
      expiresAfterMin: 360,
      options: [
        { id: "a", label: "Go and meet Sam", risk: "low", hint: "Skip the party" },
        { id: "b", label: "Go to the launch party", risk: "low", hint: "Be seen where it counts" },
        { id: "c", label: "Try to do both", risk: "medium", hint: "An hour at each, and a lot of running" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          narrative: (n) => `${n} went. Sam had picked the bench at the end of the quay and brought two coffees and no small talk. They stayed until the harbour lights came on, and ${n} did not think about work once.`,
          statDeltas: { mood: 16, social: 14 },
          people: { [LOVE]: 18, [MENTOR]: -3 },
        },
        b: {
          narrative: (n) => `${n} went to the party, shook the right hands and laughed at the right moments. The napkin stayed in a coat pocket. Sam was polite the next morning, in the way of someone who has decided not to mind.`,
          statDeltas: { social: 8, mood: -4 },
          people: { [MENTOR]: 5, [LOVE]: -8 },
        },
        c: {
          narrative: (n) => `${n} did an hour at the party and ran the length of the quay to be forty minutes late. Sam had waited, and laughed at the state of ${n}, and it was good, if short. Everyone got half of ${n} that night.`,
          statDeltas: { energy: -16, mood: 4, social: 8 },
          people: { [LOVE]: 6 },
        },
      },
    },
    {
      prompt: (n) => `Priya's deposit has fallen through. She needs 600 by Monday and hates that she is asking. ${n} has almost exactly that much put by.`,
      expiresAfterMin: 480,
      options: [
        { id: "a", label: "Lend her the money", risk: "medium", hint: "It is most of the savings" },
        { id: "b", label: "Offer the sofa instead", risk: "low", hint: "A crowded month" },
        { id: "c", label: "Say you can't", risk: "low", hint: "Keep the cushion" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          narrative: (n) => `${n} transferred it before there was time to think. Priya did not say thank you; she turned up with a key cut for her new front door and put it on ${n}'s ring herself.`,
          statDeltas: { money: -600, mood: 6 },
          people: { [FRIEND]: 20 },
        },
        b: {
          narrative: (n) => `Priya took the sofa for a month. The flat was too small and there was never any hot water, and ${n} had not laughed that much in a year.`,
          statDeltas: { social: 14, energy: -6, mood: 5 },
          people: { [FRIEND]: 9 },
        },
        c: {
          narrative: (n) => `${n} said it wasn't possible right now. Priya said of course, no, of course, and found the money somewhere else. She did not say where.`,
          statDeltas: { mood: -8 },
          people: { [FRIEND]: -15 },
        },
      },
    },
    {
      prompt: (n) => `The deadline has moved up two days. Victor has already announced that he will 'power through the night'. Daniel looks at ${n} and says nothing, which is how he asks.`,
      expiresAfterMin: 300,
      options: [
        { id: "a", label: "Work through the night", risk: "medium", hint: "Be the one who stayed" },
        { id: "b", label: "Work a sane day and say so", risk: "low", hint: "It will be done by noon tomorrow" },
      ],
      defaultOptionId: "a",
      outcomes: {
        a: {
          narrative: (n) => `${n} stayed. By four the work was done and so was ${n}. Daniel found them asleep on the layout table at seven, covered them with his coat, and added a line to the next pay slip.`,
          statDeltas: { energy: -30, health: -6, money: 150, mood: -2 },
          people: { [MENTOR]: 7 },
          healthRisk: 0.02,
        },
        b: {
          narrative: (n) => `${n} said, as evenly as possible, that it would be right by noon and wrong by midnight. Daniel raised an eyebrow. It was right by noon. Victor's version had to be redone.`,
          statDeltas: { mood: 8, energy: -5 },
          people: { [MENTOR]: 4, [RIVAL]: -5 },
        },
      },
    },
  ],
  mid: [
    {
      prompt: (n) => `Daniel is retiring for good and offers ${n} first refusal on his oldest clients. Going independent would mean remortgaging the house and no salary for six months. Sam says, 'Tell me what you want, not what's sensible.'`,
      expiresAfterMin: 540,
      options: [
        { id: "a", label: "Strike out alone", risk: "medium", hint: "Your own name on the door" },
        { id: "b", label: "Stay and take the top job", risk: "low", hint: "Security, and someone else's name" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          narrative: (n) => `${n} signed the papers with a borrowed pen. The first office was one room over a chandler's with a view of the bins. Daniel came to the opening, looked around, and said, 'It took you long enough.'`,
          statDeltas: { money: -1500, mood: 18, energy: -10 },
          people: { [MENTOR]: 12, [LOVE]: 6 },
          facts: (n) => ({ occupation: "Founder and principal", employer: `${n} & Co.` }),
        },
        b: {
          narrative: (n) => `${n} stayed, and moved into Daniel's office, and kept his terrible lamp. The salary went up. Some nights the road not taken is very loud.`,
          statDeltas: { money: 400, mood: 4 },
          people: { [RIVAL]: -6 },
        },
      },
    },
    {
      prompt: (n) => `Sam's father has been taken to hospital four hours north. The motorway is closed for the storm; the coast road is open, barely. Sam is by the door with the keys, not asking ${n} for anything.`,
      expiresAfterMin: 240,
      options: [
        { id: "a", label: "Drive the coast road tonight", risk: "high", hint: "Be there by morning, through the storm" },
        { id: "b", label: "Take the first train at dawn", risk: "low", hint: "Safe, and six hours later" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `${n} drove. Four hours became seven, with the sea coming over the wall at Marsh Point. They walked into the ward at dawn. Sam's father was awake, and said, 'You two look terrible,' and Sam laughed and cried at once.`,
            statDeltas: { energy: -22, mood: 10 },
            people: { [LOVE]: 20 },
          },
          bad: {
            narrative: (n) => `The car went sideways on standing water outside Marsh Point and met the barrier at forty. They were both cut out of it alive. ${n}'s shoulder will never quite forgive the night, and neither, entirely, will ${n}.`,
            statDeltas: { health: -30, mood: -12, money: -900 },
            people: { [LOVE]: 4 },
            healthRisk: 0.1,
          },
          badChance: 0.35,
          fatalChance: 0.1,
          fatalNarrative: (n) => `The coast road was open, barely. A wave came over the wall at Marsh Point and took the car with it. Sam was pulled out. ${n} was not.`,
        },
        b: {
          narrative: (n) => `They sat up in the kitchen until the first train. Sam's father held on, and was cross that anyone had worried. Sam did not say, 'We could have been there sooner,' and ${n} heard it anyway.`,
          statDeltas: { mood: -4, energy: -8 },
          people: { [LOVE]: 6 },
        },
      },
    },
    {
      prompt: (n) => `The doctor used the word 'burnout' and then the phrase 'before something gives'. The biggest contract of the year lands on ${n}'s desk next week.`,
      expiresAfterMin: 480,
      options: [
        { id: "a", label: "Take the month off", risk: "low", hint: "Lose the contract, keep the heart" },
        { id: "b", label: "Push through one more quarter", risk: "medium", hint: "Then rest. Definitely then." },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          narrative: (n) => `${n} handed the contract to the deputy and went home at eleven on a Tuesday. The first week was unbearable. By the third, ${n} was sleeping eight hours and had remembered the names of the birds on the feeder.`,
          statDeltas: { energy: 30, health: 15, mood: 12, money: -900 },
          people: { [LOVE]: 10 },
          healthRisk: -0.08,
        },
        b: {
          narrative: (n) => `${n} pushed through. The contract was a triumph. The chest pains in the car park in March were, the doctor said, 'a warning, not an event', in the tone of someone who has given the same warning before.`,
          statDeltas: { money: 1200, energy: -25, health: -12, mood: -6 },
          people: { [LOVE]: -8 },
          healthRisk: 0.08,
        },
      },
    },
    {
      prompt: (n) => `Victor takes ${n} to an expensive lunch and offers a partnership in his firm, with a number that rewrites the mortgage. The catch arrives with the coffee: bring two of Daniel's oldest clients along.`,
      expiresAfterMin: 420,
      options: [
        { id: "a", label: "Take Victor's deal", risk: "medium", hint: "The money is real. So is the betrayal." },
        { id: "b", label: "Turn him down", risk: "low", hint: "Walk back to the office" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          narrative: (n) => `${n} shook on it. The clients came across within the month. Daniel sent a single line, 'I see,' and has not written since. The new office has a view of the whole harbour, and ${n} rarely looks at it.`,
          statDeltas: { money: 2000, mood: -8 },
          people: { [MENTOR]: -30, [RIVAL]: 20, [LOVE]: -5 },
          facts: () => ({ occupation: "Partner", employer: "Hale Partners" }),
        },
        b: {
          narrative: (n) => `${n} finished the coffee, thanked Victor for lunch, and walked back along the quay. Daniel heard about it by Thursday, as Daniel hears everything, and left a bottle on the desk with no card.`,
          statDeltas: { mood: 9 },
          people: { [MENTOR]: 12, [RIVAL]: -15 },
        },
      },
    },
    {
      prompt: (n) => `The keynote at the Lisbon conference is finally ${n}'s to give. It falls on the tenth anniversary with Sam, who booked the cabin at Gull Point back in January.`,
      expiresAfterMin: 420,
      options: [
        { id: "a", label: "Give the keynote", risk: "medium", hint: "Once in a career" },
        { id: "b", label: "Go to the cabin", risk: "low", hint: "Once in a marriage" },
      ],
      defaultOptionId: "a",
      outcomes: {
        a: {
          narrative: (n) => `The keynote went well; people stood. ${n} rang the cabin from the hotel afterwards and let it ring a long time. Sam had gone anyway, alone, and said the sunsets were very good.`,
          statDeltas: { money: 600, mood: 4, social: 6 },
          people: { [LOVE]: -18 },
        },
        b: {
          narrative: (n) => `${n} turned Lisbon down by email and felt sick for a day. Then there was the cabin, and the stove that smoked, and Sam reading aloud by lamplight, and ${n} could not remember what the keynote was meant to be about.`,
          statDeltas: { mood: 15, energy: 10, social: 6 },
          people: { [LOVE]: 16 },
        },
      },
    },
    {
      prompt: (n) => `An aunt nobody ever mentioned has left ${n} eight thousand. Priya knows a man with a 'sure thing' restaurant on the quay who needs exactly that much by Friday.`,
      expiresAfterMin: 480,
      options: [
        { id: "a", label: "Invest with Priya's contact", risk: "medium", hint: "Double it or lose it" },
        { id: "b", label: "Put it against the mortgage", risk: "low", hint: "Dull and certain" },
        { id: "c", label: "Spend half on a trip with Sam", risk: "low", hint: "Somewhere with no signal" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `Against all reason, the restaurant worked. It is booked out until spring, there is a dish named after Priya, and ${n} gets a cheque every quarter and the corner table whenever they like.`,
            statDeltas: { money: 14000, mood: 14 },
            people: { [FRIEND]: 10 },
          },
          bad: {
            narrative: (n) => `The restaurant lasted five months. The man is 'between ventures' and not answering his phone. Priya has apologised so many times that ${n} has started apologising back.`,
            statDeltas: { mood: -15 },
            people: { [FRIEND]: -6 },
          },
          badChance: 0.5,
        },
        b: {
          narrative: (n) => `${n} paid it straight off the mortgage and received, in return, a letter from the bank. It was the most sensible thing ${n} had done in a decade and it felt like nothing at all.`,
          statDeltas: { money: 8000, mood: 4 },
        },
        c: {
          narrative: (n) => `They went north, to an island with one shop and no signal, and stayed three weeks instead of two. ${n} came back with half the money, a sunburn, and Sam's handwriting all through the guidebook.`,
          statDeltas: { money: 4000, mood: 18, energy: 15 },
          people: { [LOVE]: 14 },
        },
      },
    },
  ],
  late: [
    {
      prompt: (n) => `A young firm offers to buy out the practice. The number is good. The email ends: 'We would of course keep ${n}'s name on the door for the first year.'`,
      expiresAfterMin: 540,
      options: [
        { id: "a", label: "Sell and retire", risk: "low", hint: "The number is good" },
        { id: "b", label: "Stay on, three days a week", risk: "low", hint: "Not yet" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          narrative: (n) => `${n} signed. They took the name off the door in eleven months, not twelve. Sam bought a second deckchair, and it turns out that a Tuesday with nothing in it is a thing a person can learn to like.`,
          statDeltas: { money: 9000, energy: 15, mood: 3 },
          people: { [LOVE]: 8 },
          facts: () => ({ occupation: "Retired" }),
        },
        b: {
          narrative: (n) => `${n} wrote back: 'Thank you, no.' The young firm sent flowers anyway. The work goes slower now and is better for it, and the new ones have started asking ${n} the questions they are afraid to ask each other.`,
          statDeltas: { money: 800, mood: 9, energy: -6 },
        },
      },
    },
    {
      prompt: (n) => `The cardiologist lays it out for ${n}: a new valve operation with a real chance of not waking up, or tablets and 'taking things very gently from now on'. Sam is holding ${n}'s hand hard enough to hurt.`,
      expiresAfterMin: 480,
      options: [
        { id: "a", label: "Have the operation", risk: "high", hint: "A risk now for more good years" },
        { id: "b", label: "Manage it with tablets", risk: "low", hint: "Smaller days, safer ones" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `${n} woke up to Sam asleep in the chair with a newspaper over their face. Six weeks later ${n} walked the whole harbour wall without stopping, and stood at the end of it for a long time.`,
            statDeltas: { health: 25, energy: -15, mood: 12 },
            people: { [LOVE]: 8 },
            healthRisk: -0.25,
          },
          bad: {
            narrative: (n) => `There were complications. ${n} was in the ward for a month and came home thinner and slower, with a second scar and a stick. Alive, the surgeon pointed out, which was the deal.`,
            statDeltas: { health: -25, energy: -20, mood: -10 },
            healthRisk: 0.1,
          },
          badChance: 0.3,
          fatalChance: 0.12,
          fatalNarrative: (n) => `${n} squeezed Sam's hand, made a joke about the gown, and was wheeled through the doors. The surgeon came out at four with her cap in her hands. There had been a real chance, she had said, and there had.`,
        },
        b: {
          narrative: (n) => `${n} chose the tablets. The days are smaller now: one flight of stairs, one glass, no harbour wall in winter. Sam has stopped watching ${n} breathe at night, mostly.`,
          statDeltas: { mood: -4, energy: -5 },
          healthRisk: 0.03,
        },
      },
    },
    {
      prompt: (n) => `Victor Hale is in the hospice on Marsh Lane. He has asked, through a nurse, whether ${n} would come. Forty years of December cards, and this.`,
      expiresAfterMin: 420,
      options: [
        { id: "a", label: "Go and see him", risk: "low", hint: "Say it, whatever it is" },
        { id: "b", label: "Send a card", risk: "low", hint: "Keep it at arm's length" },
      ],
      defaultOptionId: "a",
      outcomes: {
        a: {
          narrative: (n) => `${n} went. Victor was very small in the bed and still had the smile. 'You were always better than me,' he said. 'I just stood nearer the door.' They talked until the nurse sent ${n} home. He died that Friday.`,
          statDeltas: { mood: 12, social: 10 },
          people: { [RIVAL]: 45 },
        },
        b: {
          narrative: (n) => `${n} sent a card and spent an hour choosing the words. It came back a fortnight later, unopened, with a note from the hospice. ${n} keeps it in the desk and has not thrown it away.`,
          statDeltas: { mood: -8 },
          people: { [RIVAL]: 5 },
        },
      },
    },
    {
      prompt: (n) => `Daniel's granddaughter has started at the firm and is making every mistake ${n} made at twenty-two, with the same expression. She asks, very formally, for an hour a week.`,
      expiresAfterMin: 480,
      options: [
        { id: "a", label: "Take her on", risk: "low", hint: "An hour a week, probably more" },
        { id: "b", label: "Recommend a course", risk: "low", hint: "Keep the afternoons" },
      ],
      defaultOptionId: "a",
      outcomes: {
        a: {
          narrative: (n) => `The hour became two. She argues, which Daniel never allowed, and ${n} finds they like it. Last week ${n} circled one line of her work and wrote 'this' beside it, and only afterwards realised whose handwriting that was.`,
          statDeltas: { mood: 15, social: 12, energy: -6 },
          people: { [MENTOR]: 10 },
        },
        b: {
          narrative: (n) => `${n} sent her a link to a course. She thanked ${n} politely and has not asked again. She is very good. Someone else will get to say they taught her.`,
          statDeltas: { mood: -4, energy: 4 },
        },
      },
    },
    {
      prompt: (n) => `Priya, seventy and unrepentant, has chartered a small boat to sail round Gull Point 'one last time'. The forecast says force six by the afternoon. She is already holding ${n}'s coat.`,
      expiresAfterMin: 300,
      options: [
        { id: "a", label: "Sail with her", risk: "high", hint: "One more dawn at Gull Point" },
        { id: "b", label: "Wave her off from the wall", risk: "low", hint: "Dry land, and worry" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `They rounded the point with the rail under water and both of them howling. Priya pointed at the cliffs and said, 'We jumped off that.' They were back in harbour an hour before the weather, soaked, seventy, and nineteen.`,
            statDeltas: { mood: 25, social: 20, energy: -15 },
            people: { [FRIEND]: 15 },
          },
          bad: {
            narrative: (n) => `The squall came early. The boom caught ${n} across the shoulder and they were towed in by the lifeboat, wrapped in foil. Sam did not shout, which was how ${n} knew how bad it had looked from the wall.`,
            statDeltas: { health: -22, mood: -6, energy: -15 },
            people: { [FRIEND]: 6, [LOVE]: -6 },
            healthRisk: 0.1,
          },
          badChance: 0.4,
          fatalChance: 0.12,
          fatalNarrative: (n) => `The squall came early off Gull Point and the boat went over in the second gust. The lifeboat found Priya holding the hull. ${n} had gone into the same water they jumped into at twenty-two.`,
        },
        b: {
          narrative: (n) => `${n} stood on the harbour wall and watched the sail get small. Priya came back wet and triumphant and said ${n} had missed everything. They drank the flask on the wall anyway.`,
          statDeltas: { mood: -2, social: 8 },
          people: { [FRIEND]: 2 },
        },
      },
    },
  ],
};

const ALL_CROSSROADS = Object.values(CROSSROADS).flat();
const optionsKey = (options: { label: string }[]) => options.map((o) => o.label).join("|");
const BY_OPTIONS = new Map(ALL_CROSSROADS.map((c) => [optionsKey(c.options), c]));

function toConsequence(outcome: Outcome, name: string, npcIdByName: Map<string, string>, fatal: boolean, narrative?: string): DecisionConsequence {
  return {
    narrative: narrative ?? outcome.narrative(name),
    statDeltas: outcome.statDeltas,
    npcAffinityDeltas: Object.entries(outcome.people ?? {})
      .map(([npcName, delta]) => ({ npcId: npcIdByName.get(npcName) ?? "", delta }))
      .filter((d) => d.npcId),
    factChanges: outcome.facts?.(name) ?? {},
    healthRiskDelta: outcome.healthRisk ?? 0,
    fatal,
  };
}

export function resolveDecision(input: {
  name?: string;
  state: { needs: { energy: number }; money: number };
  npcs?: { id: string; name: string }[];
  decision: { prompt: string; options: DecisionOption[] };
  chosenOptionId: string;
}): DecisionConsequence {
  const name = input.name || "They";
  const option = input.decision.options.find((o) => o.id === input.chosenOptionId)!;
  const npcIds = new Map((input.npcs ?? []).map((n) => [n.name, n.id]));
  // MOCK_HIGH_RISK=fatal makes every high-risk choice end the life, for demo walkthroughs and tests.
  const forcedFatal = process.env.MOCK_HIGH_RISK === "fatal" && option.risk === "high";

  const authored = BY_OPTIONS.get(optionsKey(input.decision.options))?.outcomes[option.id];
  if (!authored) return genericOutcome(name, option, forcedFatal);

  if ("narrative" in authored) return toConsequence(authored, name, npcIds, false);

  // The same dilemma can come round again; the outcome depends on the state they are in.
  const rng = seededRng(input.decision.prompt, option.id, Math.round(input.state.money), Math.round(input.state.needs.energy));
  const roll = rng();
  const fatalChance = authored.fatalChance ?? 0;
  if (authored.fatalNarrative && (forcedFatal || roll < fatalChance)) {
    return toConsequence(authored.bad, name, npcIds, true, authored.fatalNarrative(name));
  }
  return toConsequence(roll < fatalChance + authored.badChance ? authored.bad : authored.good, name, npcIds, false);
}

/** For decisions that did not come from this pack (the static fallback pool). */
function genericOutcome(name: string, option: DecisionOption, forcedFatal: boolean): DecisionConsequence {
  if (option.risk === "high") {
    return {
      narrative: forcedFatal
        ? `"${option.label}" went terribly wrong. There was no time to react, and nothing anyone could have done.`
        : `${name} went through with it. It was reckless, it hurt, and it left a mark that took weeks to fade.`,
      statDeltas: { health: -18, mood: -6, energy: -10 },
      npcAffinityDeltas: [],
      factChanges: {},
      healthRiskDelta: 0.06,
      fatal: forcedFatal,
    };
  }
  return {
    narrative: `${name} chose to ${option.label.charAt(0).toLowerCase()}${option.label.slice(1)}, and life rearranged itself around the decision.`,
    statDeltas: option.risk === "medium" ? { mood: 6, energy: -6, money: 80 } : { mood: 4 },
    npcAffinityDeltas: [],
    factChanges: {},
    healthRiskDelta: 0,
    fatal: false,
  };
}

// ---------------------------------------------------------------------------
// 4.3 Narration
// ---------------------------------------------------------------------------

const NARRATION: Record<string, string[]> = {
  sleep: [
    "The bakery ovens rumble on below, and sleep comes anyway.",
    "A deep, dreamless stretch of dark, the kind that does not happen often enough.",
    "The gulls start before the alarm does. {n} turns over and steals another hour.",
  ],
  eat: [
    "{n} eats without hurrying for once, and notices the food.",
    "A meal taken a little too fast, with one eye on the clock.",
    "Something warm, something simple, and ten minutes of looking out of the window.",
  ],
  work: [
    "Head down, the hours going by in the particular silence of people concentrating.",
    "{n} finds the thread of it mid-morning and does not look up until the light has changed.",
    "A long stretch of small decisions, most of them right.",
  ],
  commute: [
    "The tram rattles along the quay with the harbour sliding past the window.",
    "{n} stands the whole way, reading over a stranger's shoulder.",
    "Rain on the glass, and the same faces as every other day.",
  ],
  exercise: [
    "It hurts in the way that means it is working.",
    "{n} is out of breath in four minutes and grinning in ten.",
    "Sweat, effort, and the clean tiredness that comes after.",
  ],
  socialize: [
    "The talk goes everywhere and settles nowhere, which is the point of it.",
    "{n} laughs properly, the kind that leaves the ribs sore.",
    "Nobody checks the time until the staff start stacking chairs.",
  ],
  leisure: [
    "An hour with nothing owed to anyone.",
    "{n} loses track of time, pleasantly, on purpose.",
    "The quiet part of the day, kept for no reason except that it is good.",
  ],
  hygiene: [
    "The boiler behaves, and the day starts clean.",
    "{n} takes five extra minutes under the water and counts it as a decision.",
    "A face in the mirror that will do.",
  ],
  chores: [
    "The small, dull work of keeping a life in order.",
    "{n} finds, under the pile, three things thought lost for good.",
    "It does not take as long as the dreading of it did.",
  ],
  shopping: [
    "The market is closing; the best of it is cheap and slightly bruised.",
    "{n} comes away with everything on the list and two things that were not.",
    "A slow walk between stalls, a bag getting heavier.",
  ],
  study: [
    "The words start to hold still on the page.",
    "{n} reads the same paragraph three times and then, suddenly, has it.",
    "A quiet room, a lamp, and the slow pleasure of understanding something.",
  ],
  rest: [
    "{n} sits down for a minute and stays for an hour.",
    "Nothing happens, at length, and it is exactly what was needed.",
    "Eyes closed, not asleep, letting the day settle.",
  ],
};

export function narrate(input: {
  name?: string;
  events: { id: string; title: string; activityType: string | null; withNpcs: string[] }[];
}): AiOutput<"NarrateMoment"> {
  const name = input.name || "They";
  return {
    narratives: input.events.map((e) => {
      const pool = (e.activityType && NARRATION[e.activityType]) || ["{n} takes it in, and the day moves on."];
      const line = pool[Math.floor(seededRng(e.id)() * pool.length)]!.replaceAll("{n}", name);
      const company = e.withNpcs.length ? ` ${e.withNpcs.map(first).join(" and ")} ${e.withNpcs.length > 1 ? "are" : "is"} there too.` : "";
      return { id: e.id, text: `${line}${company}` };
    }),
  };
}

// ---------------------------------------------------------------------------
// 4.5 Recap
// ---------------------------------------------------------------------------

const RECAP: Record<Phase, { headline: (n: string, days: number) => string; filler: { title: string; text: (n: string) => string }[]; memory: (n: string) => string }> = {
  early: {
    headline: (n, days) => `${days} days of ${n} finding a foothold`,
    filler: [
      { title: "The tram, the studio, the tram", text: (n) => `${n} kept turning up, which at this stage is most of the job.` },
      { title: "Lunches at the Blue Door", text: (n) => `Sam has started having ${n}'s order ready before it is asked for.` },
      { title: "Priya, unannounced", text: () => `She arrived twice with a plan and once with a ladder. Nobody asked about the ladder.` },
    ],
    memory: (n) => `${n} is settling into Harbour City: long days at work, lunches at Sam's counter, Priya in and out of the flat.`,
  },
  mid: {
    headline: (n, days) => `${days} days of the climb, and what it is costing ${n}`,
    filler: [
      { title: "Late again", text: (n) => `${n} was home after eight more nights than not.` },
      { title: "A note on the fridge", text: () => `Sam's handwriting, getting shorter each time.` },
      { title: "Tuesdays with Daniel", text: (n) => `He still reads everything twice, and still tells ${n} the truth.` },
    ],
    memory: (n) => `${n} is carrying a great deal: the work is good, the hours are not, and Sam has started to say so.`,
  },
  late: {
    headline: (n, days) => `${days} quiet days for ${n}`,
    filler: [
      { title: "Three days a week", text: (n) => `${n} went in, taught more than worked, and came home before dark.` },
      { title: "The harbour walk", text: () => `Slower than it used to be, and stopped more often to look.` },
      { title: "Evenings with Sam", text: () => `The radio, the garden, and an argument about salt that is now in its fifth decade.` },
    ],
    memory: (n) => `${n}'s days are slower now: a little work, the harbour walk, long evenings with Sam.`,
  },
};

export function recap(input: {
  name?: string;
  ageYears?: number;
  fromSimDay: number;
  toSimDay: number;
  stateBefore: { needs: { health: number; mood: number }; money: number };
  stateAfter: { needs: { health: number; mood: number }; money: number };
  resolvedEvents: { simDay: number; title: string }[];
}): AiOutput<"GenerateRecap"> {
  const name = input.name || "They";
  const pack = RECAP[phaseForAge(input.ageYears ?? 25)];
  const days = input.toSimDay - input.fromSimDay + 1;

  const highlights = input.resolvedEvents.slice(-4).map((e) => ({
    simDay: e.simDay,
    title: e.title,
    text: e.title.startsWith("Decided alone")
      ? `Nobody was there to ask, so ${name} made the call alone and has been living with it since.`
      : e.title.startsWith("Chose")
        ? `A choice that is still playing out.`
        : `${name} is still thinking about it.`,
  }));
  for (let i = 0; highlights.length < 3; i++) {
    const f = pack.filler[i]!;
    highlights.push({ simDay: Math.min(input.toSimDay, input.fromSimDay + i), title: f.title, text: f.text(name) });
  }

  const money = input.stateAfter.money - input.stateBefore.money;
  const health = input.stateAfter.needs.health - input.stateBefore.needs.health;
  const drift =
    health <= -10
      ? `${name} is in worse shape than when you left.`
      : money >= 500
        ? `${name} is a little better off than when you left.`
        : money <= -500
          ? `Money has been tight while you were gone.`
          : `Life kept its shape while you were gone.`;

  return {
    headline: pack.headline(name, days),
    highlights: [...highlights, { simDay: input.toSimDay, title: "Where things stand", text: drift }].slice(0, 5),
    weekMemories: [pack.memory(name)],
  };
}

// ---------------------------------------------------------------------------
// 4.6 Obituary
// ---------------------------------------------------------------------------

export function obituary(input: {
  name: string;
  facts: LifeFacts;
  ageAtDeath: number;
  causeOfDeath: { category: string; description: string };
  topEvents: { ageYears: number; title: string }[];
  npcs: { name: string; role: string; affinity: number }[];
  decisionsMade: number;
}): AiOutput<"GenerateObituary"> {
  const { name, facts, ageAtDeath } = input;
  const phase = phaseForAge(ageAtDeath);
  const byRole = (role: string) => input.npcs.find((n) => n.role === role);
  const partner = byRole("partner");
  const friend = byRole("friend") ?? input.npcs[0];
  const closest = [...input.npcs].sort((a, b) => b.affinity - a.affinity)[0];
  const rival = byRole("rival");
  const reconciled = rival && rival.affinity > 20;

  const opening = {
    early: `${name} of ${facts.city} has died at ${ageAtDeath}, with almost everything still ahead.`,
    mid: `${name} of ${facts.city} has died at ${ageAtDeath}, in the middle of things.`,
    late: `${name} of ${facts.city} has died at ${ageAtDeath}, after a long life lived mostly within sight of the harbour.`,
  }[phase];

  const work =
    facts.occupation === "Retired"
      ? `${name} spent a working life in this town and retired with the name still on the door.`
      : `${name} was a ${facts.occupation.toLowerCase()}${facts.employer ? ` at ${facts.employer}` : ""}, and was known for getting it right by noon rather than wrong by midnight.`;

  const people = [
    partner ? `${name} is survived by ${first(partner.name)}, who knew where the good tomatoes were and who waited up.` : `${name} never did work up the nerve to answer the napkin from the Blue Door Cafe.`,
    friend ? `${friend.name}, friend of a lifetime, says there was always a plan, and that ${name} went along with more of them than was wise.` : "",
    reconciled ? `Old quarrels were mended before the end.` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const chosen = input.topEvents.filter((e) => e.title.startsWith("Chose:"));
  const highlights = input.topEvents.slice(0, 5).map((e) => ({
    ageYears: e.ageYears,
    title: e.title.replace(/^Chose: /, "").replace(/^Decided alone: /, ""),
    text: e.title.startsWith("Chose:")
      ? `At ${e.ageYears}, a choice made on purpose.`
      : e.title.startsWith("Decided alone")
        ? `At ${e.ageYears}, a call made with nobody watching.`
        : `At ${e.ageYears}, and remembered long after.`,
  }));
  if (highlights.length === 0) {
    highlights.push({ ageYears: ageAtDeath, title: "A flat above a bakery", text: "Where it started: one suitcase, no hot water, and the smell of bread at five in the morning." });
  }

  return {
    headline: {
      early: `${name}, ${ageAtDeath}: just getting started`,
      mid: `${name}, ${ageAtDeath}: gone in the middle of the climb`,
      late: `${name}, ${ageAtDeath}: a life within sight of the harbour`,
    }[phase],
    obituary: `${opening} ${input.causeOfDeath.description} ${work} ${people} ${name} wanted, in ${name}'s own words, to ${(facts.goals[0] ?? "live well").charAt(0).toLowerCase()}${(facts.goals[0] ?? "live well").slice(1)}. Friends are asked to walk the harbour wall at dusk, and to look at the lights for a while.`,
    highlights,
    stats: {
      yearsLived: ageAtDeath,
      careers: [facts.occupation],
      closestPerson: closest?.name ?? "No one in particular",
      biggestRisk: chosen[0]?.title.replace(/^Chose: /, "") ?? "Moving to Harbour City with one suitcase",
    },
    legacyHook:
      input.decisionsMade > 0
        ? `${name} left a sketchbook with the last third of its pages empty, and a note inside the cover: 'Your turn.'`
        : `${name} left a sketchbook nobody had ever been shown, every page of it full.`,
  };
}
