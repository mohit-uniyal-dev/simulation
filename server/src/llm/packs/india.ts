import { INDIA_CAREERS } from "./india-careers";
import type { StoryPack, Track } from "./types";
import { first } from "./types";

/**
 * The India story pack: one hand-written life for the keyless provider, set in an
 * Indian city. Same three-phase arc as the Global pack (finding a foothold, the climb
 * and its cost, what is left to hold), with its own cast, days, crossroads and voice.
 * All money is in rupees.
 */

const MENTOR = "Raghav Iyer";
const FRIEND = "Tanvi Deshpande";
const LOVE = "Kiran Rao";
const RIVAL = "Vikram Malhotra";
const PARENT = "Maa";

const TRACKS: Track[] = [
  {
    employer: "Kaveri Design Studio",
    workplace: "studio",
    workScene: "office_desk_work",
    jobs: { early: "Junior visual designer", mid: "Creative director", late: "Founding partner, three days a week" },
    sideGig: "a rush logo and menu for a new brewpub",
    bigJob: "the Sundaram Textiles pitch",
    firstWin: "First hoarding of their own design up on the main road",
  },
  {
    employer: "The Deccan Dispatch",
    workplace: "newsroom",
    workScene: "office_desk_work",
    jobs: { early: "Trainee reporter", mid: "City editor", late: "Consulting editor, three days a week" },
    sideGig: "ghost-writing a builder's glossy brochure",
    bigJob: "the water-tanker pricing story",
    firstWin: "First page-one byline",
  },
  {
    employer: "Malgudi Kitchen",
    workplace: "kitchen",
    workScene: "restaurant_eat",
    jobs: { early: "Commis chef", mid: "Head chef", late: "Chef-partner, three days a week" },
    sideGig: "catering a sangeet for two hundred",
    bigJob: "the tasting menu for the food critics",
    firstWin: "First dish of their own on the specials board",
  },
];

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export const INDIA_PACK: StoryPack = {
  code: "IN",
  tracks: TRACKS,
  careers: INDIA_CAREERS,
  cities: ["Bengaluru", "Pune", "Mumbai"],

  npcs: {
    early: [
      { name: MENTOR, role: "colleague", affinity: 20, summary: "Boss and reluctant mentor. Reads everything twice, praises almost nothing." },
      { name: FRIEND, role: "friend", affinity: 70, summary: "Best friend since college. Found the PG. Always has a plan and a scooty." },
      { name: LOVE, role: "other", affinity: 25, summary: "Runs the counter at Kaapi Katte. Remembers every regular's order." },
      { name: RIVAL, role: "rival", affinity: -15, summary: "Joined the same week. Charming, quick, and always nearest the credit." },
      { name: PARENT, role: "family", affinity: 75, summary: "Calls every Sunday at ten. Asks about food first, marriage second." },
    ],
    mid: [
      { name: MENTOR, role: "colleague", affinity: 55, summary: "Old boss, semi-retired. Still comes in on Tuesdays with his own steel tumbler." },
      { name: FRIEND, role: "friend", affinity: 80, summary: "Best friend of twenty years. The only one who can make them leave work on time." },
      { name: LOVE, role: "partner", affinity: 65, summary: "Partner. Kaapi Katte has three branches now. Leaves notes on the fridge." },
      { name: RIVAL, role: "rival", affinity: -30, summary: "Runs the rival firm across town. Sends a box of kaju katli every Diwali, unsigned." },
      { name: PARENT, role: "family", affinity: 80, summary: "Older now, alone in the family house. Says she is fine. Calls twice on Sundays." },
    ],
    late: [
      { name: MENTOR, role: "colleague", affinity: 75, summary: "The late mentor. His granddaughter has just joined the firm." },
      { name: FRIEND, role: "friend", affinity: 85, summary: "Best friend of forty years. Unrepentant. Still has a scooty." },
      { name: LOVE, role: "partner", affinity: 85, summary: "Partner of a lifetime. Retired from the cafes. Has opinions about the balcony plants." },
      { name: RIVAL, role: "rival", affinity: -10, summary: "Old rival, now unwell. Things were never said." },
      { name: PARENT, role: "family", affinity: 90, summary: "Gone some years now. The Sunday phone call is still a habit of the hand." },
    ],
  },

  chapters: { early: "Finding a foothold", mid: "The climb and its cost", late: "What is left to hold" },
  startingMoney: { early: 30000, mid: 240000, late: 525000 },

  backstory: {
    early: (c) =>
      `${c.name} is ${c.age} and three months into a room in a PG off the main road in ${c.city}, where the pressure cooker next door whistles at six every morning. ${c.background} ` +
      `The job is the reason for all of it: ${lower(c.track.jobs.early)} at ${c.track.employer}, the kind of ${c.track.workplace} where ${first(MENTOR)} Iyer reads everything twice and says almost nothing, and where ${first(RIVAL)} Malhotra, hired the same week, has already learned to stand nearest the door when praise is handed out. ` +
      `${first(FRIEND)} Deshpande moved here first; she found the PG, owns the scooty, and turns up unannounced with a plan. ` +
      `Lunch is a tiffin on good days and Kaapi Katte on the rest, partly for the filter coffee and partly because of ${first(LOVE)} behind the counter, who has never once asked what ${c.name} earns. ` +
      `${PARENT} calls every Sunday at ten and asks about food first and marriage second. ` +
      `Evenings belong to ${lower(c.interest)} when the metro has left any energy over. There is not much money and there is no plan B. ${c.name} wants this to be the year something starts.`,
    mid: (c) =>
      `${c.name} is ${c.age} and has been at ${c.track.employer} for the better part of two decades, long enough to have a title, ${lower(c.track.jobs.mid)}, and a cabin nobody else walks into without knocking. ${c.background} ` +
      `${first(MENTOR)} Iyer still comes in on Tuesdays with his own steel tumbler, slower on the stairs, and still reads everything twice. ${first(RIVAL)} Malhotra left years ago to start a rival firm and sends a box of kaju katli every Diwali that is impossible to read as either friendly or not. ` +
      `Home is a 2BHK in ${c.city} with a home-loan EMI and ${first(LOVE)}, whose one coffee counter is now three, and who has started leaving notes on the fridge that say things like 'come home before the dal goes cold'. ` +
      `${first(FRIEND)} Deshpande is everyone's favourite aunt and remains the only person who can make ${c.name} leave work on time. ${PARENT} is alone in the family house now and says she is fine. ` +
      `The work is good. The hours are not. ${c.interest} has become something ${c.name} used to do. The doctor has begun asking pointed questions about sleep, and ${c.name} has begun to wonder what, exactly, the climbing was for.`,
    late: (c) =>
      `${c.name} is ${c.age} and works three days a week now, which everyone agrees is sensible and which ${c.name} privately considers a negotiated surrender. ${c.background} ` +
      `The name is still on the board at ${c.track.employer}. ${first(MENTOR)} Iyer has been gone four years; his granddaughter has just started in the ${c.track.workplace} and makes every mistake ${c.name} made at twenty-two, with the same expression. ` +
      `${first(LOVE)} has handed the cafes over and has opinions about the balcony plants. They have been together long enough to finish each other's arguments. ` +
      `${first(FRIEND)} Deshpande, unrepentant at seventy, still turns up unannounced with a plan, though the plans now involve more sitting down. ${first(RIVAL)} Malhotra is unwell, by all accounts, and there are things that were never said. ` +
      `${PARENT} is gone, and the hand still reaches for the phone at ten on Sundays. ` +
      `The knees complain on the stairs of the ${c.city} metro. ${c.interest} has come back, slowly, like the first rain. There is time now, which was the one thing there was never enough of, and ${c.name} is still working out what it is for.`,
  },

  facts: (phase, c) => ({
    occupation: c.track.jobs[phase],
    employer: c.track.employer,
    home: { early: "A single room in a PG off the main road", mid: "A 2BHK flat with a home loan on it", late: "The same 2BHK, loan long paid off" }[phase],
    city: c.city,
    routines: {
      early: ["Filter coffee at Kaapi Katte", `${c.interest} when the commute leaves any energy`, "Maa's call on Sunday at ten"],
      mid: ["First coffee from Kiran, before the phone comes on", "Tuesdays with Raghav sir", "A call to Maa on the drive home"],
      late: ["A slow breakfast with the paper and two coffees", "The evening walk round the lake, weather permitting", `${c.interest} most afternoons`],
    }[phase],
    goals: {
      early: [c.ambitious ? `Make senior at ${c.track.employer} before thirty` : "Build a life here that feels like their own", "Work up the nerve to ask Kiran out"],
      mid: [c.ambitious ? "Decide whether to go independent" : "Get the hours under control", "Be home before the dal goes cold, more often than not"],
      late: ["Hand the work on to someone who will look after it", "Say what needs saying while there is time"],
    }[phase],
    fears: {
      early: ["Being found out as not good enough", "Going back home with nothing to show for it"],
      mid: ["Burning out before the work is done", "Not being there when Maa needs someone"],
      late: ["Outliving the people who knew them young", "Leaving things unsaid"],
    }[phase],
  }),

  portraitPrompt: (c, phase) =>
    `Warm illustrated portrait of ${c.name}, age ${c.age}, a ${lower(c.track.jobs[phase])} in ${c.city}; soft monsoon window light, a steel tumbler of coffee nearby, a tired but hopeful expression.`,

  days: {
    early: [
      // Deadline day
      [
        [390, "sleep", "the PG", "home_bedroom_sleep", "", ["…the cooker next door has started already…"]],
        [30, "hygiene", "the PG", "home_bathroom_hygiene", "Bucket bath, the geyser again", ["One day I'll have hot water on demand."]],
        [30, "eat", "the PG", "home_kitchen_eat", "Poha from the PG aunty", ["She gave me extra peanuts. A good omen."]],
        [60, "commute", "the metro", "commute_transit", "Metro, then a shared auto", ["Same faces every morning. I wonder if they know mine."]],
        [270, "work", "{employer}", "WORK", "Morning review with Raghav sir", ["Raghav sir hasn't said a word. Is that good?", "Vikram is nodding at everything again."], [MENTOR, RIVAL]],
        [45, "eat", "Kaapi Katte", "cafe_social", "Filter coffee and a bun at Kiran's counter", ["Kiran remembered my order.", "Say something. Anything. Not about the rain."], [LOVE]],
        [285, "work", "{employer}", "WORK", "Deadline push", ["If I get this right, they'll have to notice.", "One more pass. Then one more."]],
        [45, "commute", "the metro", "commute_transit", "Last metro but one", ["The whole coach is asleep standing up."]],
        [60, "eat", "the PG", "home_kitchen_eat", "Maggi, again", ["I should learn to make four proper things."]],
        [105, "leisure", "the PG", "home_living_leisure", "Sketchbook on the bed", ["This is the part that's still mine."]],
        [120, "sleep", "the PG", "home_bedroom_sleep", "", ["…did I send that file?…"]],
      ],
      // Night out
      [
        [420, "sleep", "the PG", "home_bedroom_sleep", "", ["…five more minutes…"]],
        [30, "hygiene", "the PG", "home_bathroom_hygiene", "", ["Presentable. Roughly."]],
        [45, "eat", "the PG", "home_kitchen_eat", "Idli and proper chutney for once", ["Look at me, a functioning adult."]],
        [45, "commute", "the metro", "commute_transit", "", ["Tanvi has texted three times. It's eight a.m."]],
        [240, "work", "{employer}", "WORK", "Heads down in the {workplace}", ["I think I'm actually getting faster at this."], [RIVAL]],
        [60, "eat", "Kaapi Katte", "cafe_social", "Long lunch at Kaapi Katte", ["Kiran laughed at my joke. A real laugh."], [LOVE]],
        [210, "work", "{employer}", "WORK", "Afternoon corrections", ["Raghav sir wrote 'better' in the margin. Better!"], [MENTOR]],
        [45, "commute", "Tanvi's scooty", "commute_transit", "Pillion on Tanvi's scooty", ["Out by six. Don't look back."], [FRIEND]],
        [75, "exercise", "the badminton court", "gym_workout", "Badminton with Tanvi", ["She's won the set already. Of course she has."], [FRIEND]],
        [60, "eat", "Shetty's Darshini", "restaurant_eat", "Masala dosa, standing up", ["Tanvi has a plan. Tanvi always has a plan."], [FRIEND]],
        [120, "socialize", "the terrace", "bar_social", "Antakshari on the PG terrace", ["We are losing badly and I don't care."], [FRIEND]],
        [90, "sleep", "the PG", "home_bedroom_sleep", "", ["…worth it…"]],
      ],
      // Slow day
      [
        [450, "sleep", "the PG", "home_bedroom_sleep", "", ["…no alarm. Bliss…"]],
        [30, "hygiene", "the PG", "home_bathroom_hygiene", "", ["The geyser worked. A sign."]],
        [45, "eat", "the PG", "home_kitchen_eat", "Upma and a second coffee", ["Nobody's rushing me. Strange feeling."]],
        [45, "commute", "the metro", "commute_transit", "", ["Quiet coach. Got a seat."]],
        [210, "work", "{employer}", "WORK", "A slow morning in the {workplace}", ["Nobody's panicking. It's unsettling."]],
        [60, "eat", "the office terrace", "park_walk", "Maa's tiffin on the terrace", ["She couriered pickle. Across three states."]],
        [150, "work", "{employer}", "WORK", "Filing and small fixes", ["Dull, but it's my dull."]],
        [60, "shopping", "the kirana and the sabzi cart", "shop_groceries", "Sabzi run with Tanvi", ["She's haggling over tomatoes. She always haggles."], [FRIEND]],
        [60, "chores", "the PG", "home_chores", "Laundry on the terrace line", ["Please don't rain. Please don't rain."]],
        [60, "eat", "the PG", "home_kitchen_eat", "An attempt at dal-chawal", ["Edible! Definitely edible."]],
        [75, "study", "the reading room", "library_study", "Evening course at the reading room", ["Read that page three times. Got it now."]],
        [75, "leisure", "the lake path", "park_walk", "Walk back the long way, round the lake", ["I should call Maa more."]],
        [120, "sleep", "the PG", "home_bedroom_sleep", "", ["…good day…"]],
      ],
    ],
    mid: [
      // Director's day
      [
        [360, "sleep", "home", "home_bedroom_sleep", "", ["…the Sundaram numbers…"]],
        [30, "hygiene", "home", "home_bathroom_hygiene", "", ["When did I start looking like Appa?"]],
        [30, "eat", "home", "home_kitchen_eat", "Coffee standing up", ["Kiran's note on the fridge: 'before the dal goes cold'."]],
        [45, "commute", "the car", "commute_transit", "Calls from the car, in the jam", ["Three calls before the signal changes. This is the job now."]],
        [315, "work", "{employer}", "WORK", "Back-to-back reviews", ["I used to make things. Now I approve things.", "They're all waiting for me to decide."]],
        [30, "eat", "{employer}", "WORK", "Tiffin at the desk", ["I can't taste this."]],
        [330, "work", "{employer}", "WORK", "The big client, all afternoon", ["Raghav sir would have said no to this.", "Just get it over the line."], [MENTOR]],
        [45, "commute", "the car", "commute_transit", "Drive home in the dark", ["I said seven. It's nine."]],
        [60, "eat", "home", "home_kitchen_eat", "Dinner, reheated", ["Kiran waited. That's somehow worse."], [LOVE]],
        [75, "rest", "home", "home_living_leisure", "Asleep in front of the news", ["I'll just close my eyes for a second."], [LOVE]],
        [120, "sleep", "home", "home_bedroom_sleep", "", ["…tomorrow, earlier. I promise…"]],
      ],
      // Running on empty
      [
        [360, "sleep", "home", "home_bedroom_sleep", "", ["…"]],
        [30, "rest", "home", "home_bedroom_sleep", "Awake before the alarm, staring at the fan", ["My heart is doing that thing again.", "Don't look at the phone. Don't."]],
        [30, "hygiene", "home", "home_bathroom_hygiene", "", ["Grey. I look grey."]],
        [20, "eat", "home", "home_kitchen_eat", "Half a banana", ["No time."]],
        [40, "commute", "the car", "commute_transit", "", ["Did I lock the door? I locked the door."]],
        [330, "work", "{employer}", "WORK", "Firefighting", ["Everything is urgent, so nothing is.", "I can't remember the last thing I enjoyed here."], [RIVAL]],
        [20, "eat", "{employer}", "WORK", "Two biscuits and a chai that count as lunch", ["The doctor said 'before something gives'."]],
        [340, "work", "{employer}", "WORK", "Still here", ["Everyone else has gone home.", "What exactly was the climbing for?"]],
        [45, "commute", "the car", "commute_transit", "", ["I should not be driving this tired."]],
        [40, "eat", "home", "home_kitchen_eat", "Curd rice at the counter", ["Kiran's gone to bed. Fair."], [LOVE]],
        [55, "rest", "home", "home_living_leisure", "Sitting in the dark", ["Something has to change. Something has to."]],
        [130, "sleep", "home", "home_bedroom_sleep", "", ["…please, just sleep…"]],
      ],
      // Repair day
      [
        [420, "sleep", "home", "home_bedroom_sleep", "", ["…slept through. Actually slept through…"]],
        [60, "exercise", "the lake", "park_walk", "A slow jog round the lake", ["Lungs are furious. Keep going."]],
        [30, "hygiene", "home", "home_bathroom_hygiene", "", ["Colour in my face. Look at that."]],
        [45, "eat", "home", "home_kitchen_eat", "Breakfast at the table, with Kiran", ["We talked for twenty minutes. About nothing. It was lovely."], [LOVE]],
        [45, "commute", "the metro", "commute_transit", "Took the metro for old times' sake", ["I'd forgotten the view from the elevated line."]],
        [240, "work", "{employer}", "WORK", "A morning of actual {workplace} work", ["Oh. I remember why I'm good at this."], [MENTOR]],
        [60, "eat", "Kaapi Katte", "cafe_social", "Lunch with Tanvi", ["She says I look less dead. High praise."], [FRIEND]],
        [60, "shopping", "the sabzi market", "shop_groceries", "Market for tonight", ["Kiran likes the small brinjals. Get the small brinjals."]],
        [60, "chores", "home", "home_chores", "Fixing the balcony door", ["Two years I've been meaning to do this."]],
        [90, "eat", "home", "home_kitchen_eat", "Cooking together", ["We used to do this every Sunday."], [LOVE]],
        [120, "socialize", "home", "home_living_leisure", "A long call with Maa, on speaker", ["Phone's on the sofa between us. She's telling the mango story again."], [LOVE, PARENT]],
        [90, "leisure", "home", "home_living_leisure", "The old sketchbook, out of its drawer", ["Still mine. After all this, still mine."]],
        [120, "sleep", "home", "home_bedroom_sleep", "", ["…more days like this…"]],
      ],
    ],
    late: [
      // A three-day week
      [
        [420, "sleep", "home", "home_bedroom_sleep", "", ["…the koel is up before me, as usual…"]],
        [45, "hygiene", "home", "home_bathroom_hygiene", "", ["Everything takes ten minutes longer now."]],
        [60, "eat", "home", "home_kitchen_eat", "Slow breakfast with the paper", ["Kiran has read the crossword clues aloud again."], [LOVE]],
        [45, "commute", "the metro", "commute_transit", "The metro, with a seat offered", ["When did people start offering me the seat?"]],
        [210, "work", "{employer}", "WORK", "An hour with the new one, then the post", ["She makes every mistake I made. Good.", "Raghav sir would have liked her."]],
        [75, "eat", "Kaapi Katte", "cafe_social", "Lunch at the first Kaapi Katte", ["New manager. Still the same steel tumblers."]],
        [90, "leisure", "the lake", "park_walk", "The lake walk", ["Knees say no. Evening light says yes."]],
        [90, "rest", "home", "home_living_leisure", "A nap that was not planned", ["Just resting my eyes."]],
        [45, "chores", "home", "home_chores", "Watering what Kiran planted", ["I'm told the tulsi is not to be overwatered."]],
        [75, "eat", "home", "home_kitchen_eat", "Supper for two", ["Forty years and still arguing about salt."], [LOVE]],
        [135, "leisure", "home", "home_living_leisure", "Old film songs on the radio, Kiran's feet in my lap", ["This. This was the point all along."], [LOVE]],
        [150, "sleep", "home", "home_bedroom_sleep", "", ["…a good day. An ordinary, good day…"]],
      ],
      // Clinic day
      [
        [435, "sleep", "home", "home_bedroom_sleep", "", ["…"]],
        [45, "hygiene", "home", "home_bathroom_hygiene", "", ["Tablets first. Blue, white, the small pink one."]],
        [60, "eat", "home", "home_kitchen_eat", "Oats, as instructed", ["I miss a proper ghee dosa."]],
        [60, "commute", "an auto", "commute_transit", "Auto to the heart clinic", ["I know every poster in that waiting room."]],
        [120, "rest", "the heart clinic", "library_study", "The waiting room, then the cardiologist", ["She says 'at your age' a lot.", "Tell me straight. I can take it."]],
        [60, "shopping", "the medical shop", "shop_groceries", "Prescriptions and a newspaper", ["I am keeping this medical shop in business."]],
        [75, "eat", "Kaapi Katte", "cafe_social", "Coffee and a jalebi I'm not meant to have", ["One jalebi won't be what gets me."]],
        [45, "commute", "an auto", "commute_transit", "", ["Home. Quietly."]],
        [90, "rest", "home", "home_living_leisure", "Feet up, by order", ["Being looked after is harder than looking after."], [LOVE]],
        [60, "chores", "home", "home_chores", "Sorting the old trunk", ["My first salary slip. I kept my first salary slip."]],
        [75, "eat", "home", "home_kitchen_eat", "Rasam and rice", ["Kiran made Maa's rasam. I must have looked worried."], [LOVE]],
        [165, "leisure", "home", "home_living_leisure", "Old photographs", ["Look at us. We had no idea."], [LOVE]],
        [150, "sleep", "home", "home_bedroom_sleep", "", ["…not yet. Not just yet…"]],
      ],
      // Old friends
      [
        [450, "sleep", "home", "home_bedroom_sleep", "", ["…"]],
        [45, "hygiene", "home", "home_bathroom_hygiene", "", ["The good kurta. Tanvi notices."]],
        [60, "eat", "home", "home_kitchen_eat", "Breakfast on the balcony", ["Kiran was right about the plants. Don't tell Kiran."], [LOVE]],
        [105, "leisure", "the lake path", "park_walk", "A slow walk with Tanvi", ["She still walks ahead and waits. Forty years of that."], [FRIEND]],
        [120, "socialize", "Kaapi Katte", "cafe_social", "Two hours over two coffees", ["She has a plan. At seventy. Of course she does."], [FRIEND]],
        [75, "eat", "home", "home_kitchen_eat", "Late lunch", ["I laughed so much my ribs hurt."]],
        [105, "rest", "home", "home_living_leisure", "A proper afternoon sleep", ["No guilt. None at all."]],
        [90, "study", "the reading room", "library_study", "The paper, cover to cover", ["Somebody I knew is in the obituaries again."]],
        [45, "chores", "home", "home_chores", "Letters that need answering", ["I should write to Vikram. I should."]],
        [105, "eat", "Shetty's Darshini", "restaurant_eat", "Dosa at Shetty's with Kiran", ["Same corner as our first proper date."], [LOVE]],
        [90, "leisure", "home", "home_living_leisure", "Chai on the balcony after dark", ["City lights. Still look expensive."], [LOVE]],
        [150, "sleep", "home", "home_bedroom_sleep", "", ["…lucky. I have been lucky…"]],
      ],
    ],
  },

  notable: {
    early: [
      { title: () => "Raghav sir circled one line and wrote 'this' beside it", text: (n) => `${n} has looked at that one circled line eleven times since lunch.`, importance: 3, statDeltas: { mood: 8 } },
      { title: () => "The PG rent went up again", text: (n) => `The PG aunty announced it over breakfast, kindly, and ${n} did the sums on the metro.`, importance: 2, statDeltas: { money: -1500, mood: -4 } },
      { title: () => "Kiran slid over an extra bun, 'on the house'", text: (n) => `${n} ate it very slowly and has decided it meant something.`, importance: 2, statDeltas: { mood: 6, social: 4 } },
      { title: () => "Vikram presented the idea as his own", text: (n) => `Vikram said 'we' in the meeting and meant 'I', and ${n} said nothing, and is still annoyed about the nothing.`, importance: 3, statDeltas: { mood: -9 } },
      { title: (t) => t.firstWin, text: (n) => `${n} took the long way home to see it, and sent Maa a photograph before saying a word to anyone else.`, importance: 3, statDeltas: { mood: 12 } },
    ],
    mid: [
      { title: () => "Named in the industry annual", text: (n) => `Someone forwarded the page to the family group, and ${n}'s phone did not stop buzzing until midnight.`, importance: 3, statDeltas: { mood: 8, money: 7500 } },
      { title: () => "Fell asleep at the desk and woke at three in the morning", text: (n) => `The security guard had left a blanket and a flask of chai beside ${n} without waking anyone.`, importance: 2, statDeltas: { energy: -12, health: -4 } },
      { title: () => "A note on the fridge: 'before the dal goes cold'", text: (n) => `${n} read it at eleven at night, standing in the light of the open fridge.`, importance: 2, statDeltas: { mood: -6 } },
      { title: () => "Tanvi's birthday: danced until the DJ packed up", text: (n) => `${n} danced to songs from college with people from college, and felt nineteen for three whole hours.`, importance: 3, statDeltas: { social: 16, mood: 9, energy: -8 } },
      { title: () => "The geyser and the inverter died in the same week", text: (n) => `${n} paid the electrician in cash and took cold showers for four days in between.`, importance: 2, statDeltas: { money: -17500, mood: -3 } },
    ],
    late: [
      { title: () => "A former junior wrote to say thank you", text: (n) => `It came by post, handwritten, and ${n} has read it enough times to know where the folds are.`, importance: 3, statDeltas: { mood: 11 } },
      { title: () => "The knees objected to the metro stairs", text: (n) => `${n} took the lift for the first time and resented every floor of it.`, importance: 2, statDeltas: { health: -4 } },
      { title: () => "Kiran fell asleep mid-sentence, smiling", text: (n) => `${n} turned the radio down and did not finish the argument about salt.`, importance: 2, statDeltas: { mood: 6 } },
      { title: () => "Found the sketchbook from the PG days", text: (n) => `It was at the bottom of the old trunk, with a pressed bus ticket marking a page ${n} had forgotten drawing.`, importance: 3, statDeltas: { mood: 8 } },
      { title: () => "Another condolence visit this month", text: (n) => `${n} sat in a plastic chair among white flowers and knew more people in the room than expected.`, importance: 2, statDeltas: { mood: -8, social: 4 } },
    ],
  },

  crossroads: {
    early: [
      {
        prompt: (n, t) => `Vikram is quietly shopping a side job around the ${t.workplace}: ${t.sideGig}, cash in hand, due Friday. He 'can't fit it in' and offers it to ${n} with a smile that could mean anything.`,
        presenter: RIVAL,
        line: () => "Easy money, yaar. Cash, due Friday. I just can't fit it in.",
        expiresAfterMin: 360,
        options: [
          { id: "a", label: "Take the side job", risk: "medium", hint: "Good money, a brutal week" },
          { id: "b", label: "Pass on it", risk: "low", hint: "Keep the evenings" },
        ],
        defaultOptionId: "b",
        outcomes: {
          a: {
            narrative: (n) => `${n} took it, and worked until two every night that week on Maggi and stubbornness. The client paid in an envelope of five-hundreds and asked for a visiting card. Vikram looked, for once, slightly put out.`,
            statDeltas: { money: 9500, energy: -18, mood: 5 },
            people: { [RIVAL]: -4 },
            effect: { kind: "exhausted", days: 1 },
          },
          b: {
            narrative: (n) => `${n} said no thanks. Vikram shrugged and gave it to someone else, and the evenings stayed quiet and unpaid and ${n}'s own.`,
            statDeltas: { mood: 3, energy: 5 },
          },
        },
      },
      {
        prompt: (n) => `Tanvi has filled the scooty's tank. The plan: leave at four and ride up the ghat road to the hill fort for sunrise, 'before we get old and sensible'. It has rained all night. She is already holding ${n}'s helmet.`,
        presenter: FRIEND,
        line: () => "Tank's full. Hill fort, sunrise. We leave at four. You in?",
        expiresAfterMin: 300,
        options: [
          { id: "a", label: "Ride up the ghat in the rain", risk: "high", hint: "A sunrise to remember, on a wet hairpin road" },
          { id: "b", label: "Go later, by the first bus", risk: "low", hint: "Miss the sunrise, keep the day" },
          { id: "c", label: "Stay in", risk: "low", hint: "A full night's sleep" },
        ],
        defaultOptionId: "b",
        outcomes: {
          a: {
            good: {
              narrative: (n) => `The cloud broke at the last hairpin and the whole valley was under them, gold and steaming. They ate vada pav on the fort wall with numb fingers. Tanvi says it is the best thing either of them has ever done, and for once she may be right.`,
              statDeltas: { mood: 22, social: 15, energy: -12 },
              people: { [FRIEND]: 12 },
              effect: { kind: "inspired", days: 1 },
            },
            bad: {
              narrative: (n) => `The scooty slid on wet leaves at the third hairpin. ${n} came off on the gravel side, skinned from elbow to knee with a cracked wrist, and Tanvi flagged down a milk van with both hands shaking.`,
              statDeltas: { health: -28, mood: -10, energy: -15, money: -6000 },
              people: { [FRIEND]: 4 },
              healthRisk: 0.08,
              effect: { kind: "bandaged", days: 2 },
            },
            badChance: 0.4,
            fatalChance: 0.08,
            fatalNarrative: (n) => `A truck came wide round the fifth hairpin in the rain, and there was nowhere on the ghat road to go. Tanvi was thrown clear onto the verge. ${n} was not, and the sun came up over the fort without them.`,
          },
          b: {
            narrative: (n) => `They took the six o'clock bus, half asleep against the window, and reached the fort after the sunrise but before the crowds. Tanvi complained the whole way up and bought ${n} a second chai at the top. It was enough.`,
            statDeltas: { social: 12, mood: 8, energy: -6 },
            people: { [FRIEND]: 6 },
          },
          c: {
            narrative: (n) => `${n} stayed in. Tanvi sent a photograph at dawn, drenched and grinning on the fort wall, and no message with it.`,
            statDeltas: { energy: 8, social: -6, mood: -3 },
            people: { [FRIEND]: -4 },
          },
        },
      },
      {
        prompt: (n, t) => `Raghav sir wants ${n} to present ${t.bigJob} alone on Thursday. He says it is a compliment. It feels like a trap door.`,
        presenter: MENTOR,
        line: () => "Thursday's presentation is yours. Alone. Consider it a compliment.",
        expiresAfterMin: 420,
        options: [
          { id: "a", label: "Do it alone", risk: "medium", hint: "Sink or swim, in front of everyone" },
          { id: "b", label: "Ask to share it with Raghav sir", risk: "low", hint: "Safer, and smaller" },
        ],
        defaultOptionId: "b",
        outcomes: {
          a: {
            good: {
              narrative: (n) => `${n}'s voice shook for the first minute and then stopped shaking. The client said yes before the chai arrived. Raghav sir said nothing at all until the lift, and then: 'That was yours. Well done.'`,
              statDeltas: { mood: 16, money: 6000, energy: -10 },
              people: { [MENTOR]: 12, [RIVAL]: -6 },
              effect: { kind: "inspired", days: 1 },
            },
            bad: {
              narrative: (n) => `${n} lost the thread on the third slide and never got it back. Raghav sir stepped in, smoothly, which was worse. Vikram brought over a coffee afterwards, which was worse still.`,
              statDeltas: { mood: -14, energy: -10 },
              people: { [MENTOR]: -3 },
            },
            badChance: 0.35,
          },
          b: {
            narrative: (n) => `${n} asked to share it. Raghav sir nodded, did most of the talking, and afterwards said, not unkindly, 'Next time you won't ask.'`,
            statDeltas: { mood: 3, energy: -4 },
            people: { [MENTOR]: 3 },
          },
        },
      },
      {
        prompt: (n) => `Kiran writes a time and a place on the back of ${n}'s bill, and under it, 'no pressure'. It is the night of the office Diwali party, where everyone is expected, in ethnic wear, ${n} included.`,
        presenter: LOVE,
        line: () => "Saturday, seven, the bench by the lake. No pressure.",
        expiresAfterMin: 360,
        options: [
          { id: "a", label: "Go and meet Kiran", risk: "low", hint: "Skip the party" },
          { id: "b", label: "Go to the Diwali party", risk: "low", hint: "Be seen where it counts" },
          { id: "c", label: "Try to do both", risk: "medium", hint: "An hour at each, and one very fast auto" },
        ],
        defaultOptionId: "b",
        outcomes: {
          a: {
            narrative: (n) => `${n} went. Kiran had brought two coffees in a flask and no small talk. They sat on the bench until the last of the neighbourhood's rockets had gone up over the water, and ${n} did not think about work once.`,
            statDeltas: { mood: 16, social: 14 },
            people: { [LOVE]: 18, [MENTOR]: -3 },
            effect: { kind: "inspired", days: 1 },
          },
          b: {
            narrative: (n) => `${n} went to the party, lit the right diyas and laughed at the right moments. The bill stayed folded in a kurta pocket. Kiran was polite the next morning, in the way of someone who has decided not to mind.`,
            statDeltas: { social: 8, mood: -4 },
            people: { [MENTOR]: 5, [LOVE]: -8 },
          },
          c: {
            narrative: (n) => `${n} did an hour at the party and paid an auto double to be forty minutes late. Kiran had waited, and laughed at the state of ${n}'s kurta, and it was good, if short. Everyone got half of ${n} that night.`,
            statDeltas: { energy: -16, mood: 4, social: 8, money: -400 },
            people: { [LOVE]: 6 },
          },
        },
      },
      {
        prompt: (n) => `Tanvi's flatmate has backed out and the broker wants the full deposit by Monday: sixty thousand. She hates that she is asking. It is more than ${n} has put by.`,
        presenter: FRIEND,
        line: () => "I need sixty thousand by Monday. I hate that I'm asking you.",
        expiresAfterMin: 480,
        options: [
          { id: "a", label: "Lend her the deposit", risk: "medium", hint: "Every rupee saved, and then some" },
          { id: "b", label: "Offer the floor of the PG room", risk: "low", hint: "A crowded month" },
          { id: "c", label: "Say you can't", risk: "low", hint: "Keep the cushion" },
        ],
        defaultOptionId: "b",
        outcomes: {
          a: {
            narrative: (n) => `${n} emptied the account and borrowed the rest against next month's salary before there was time to think. Tanvi did not say thank you; she turned up with a key cut for her new front door and put it on ${n}'s ring herself.`,
            statDeltas: { money: -60000, mood: 6 },
            people: { [FRIEND]: 20 },
          },
          b: {
            narrative: (n) => `Tanvi took the floor for a month, on a borrowed mattress. The PG aunty charged extra for the bucket of hot water, and ${n} had not laughed that much in a year.`,
            statDeltas: { social: 14, energy: -6, mood: 5, money: -1000 },
            people: { [FRIEND]: 9 },
          },
          c: {
            narrative: (n) => `${n} said it wasn't possible right now. Tanvi said of course, no, of course, and found the money somewhere else. She did not say where.`,
            statDeltas: { mood: -8 },
            people: { [FRIEND]: -15 },
            effect: { kind: "heartbroken", days: 2 },
          },
        },
      },
      {
        prompt: (n) => `Sunday, ten sharp. Maa has 'just been sent a biodata': good family, settled, the parents are visiting next weekend. She does not know about the coffees with Kiran. She is waiting for ${n} to say something.`,
        presenter: PARENT,
        line: () => "Beta, just meet them once. What is the harm in meeting?",
        expiresAfterMin: 420,
        options: [
          { id: "a", label: "Tell Maa about Kiran", risk: "medium", hint: "The truth, on a Sunday morning" },
          { id: "b", label: "Agree to one meeting", risk: "low", hint: "Keep the peace, for now" },
          { id: "c", label: "Say you're too busy this year", risk: "low", hint: "Buy some time" },
        ],
        defaultOptionId: "c",
        outcomes: {
          a: {
            good: {
              narrative: (n) => `There was a very long silence on the line. Then Maa asked what Kiran's family did, whether Kiran ate properly, and when she could visit. She has since sent a jar of pickle addressed to both of them.`,
              statDeltas: { mood: 18, social: 8 },
              people: { [PARENT]: 6, [LOVE]: 14 },
              effect: { kind: "inspired", days: 1 },
            },
            bad: {
              narrative: (n) => `Maa said 'I see' and then said the cooker was whistling, and hung up. She did not call the next Sunday. ${n} stared at the phone at ten o'clock for a long time.`,
              statDeltas: { mood: -16, social: -6 },
              people: { [PARENT]: -18, [LOVE]: 8 },
              effect: { kind: "heartbroken", days: 2 },
            },
            badChance: 0.4,
          },
          b: {
            narrative: (n) => `${n} sat through one very polite tea with samosas and two sets of parents. Everyone was kind. Kiran found out from the photograph in the family group, and made the next morning's coffee without looking up.`,
            statDeltas: { mood: -8, social: 4 },
            people: { [PARENT]: 8, [LOVE]: -14 },
          },
          c: {
            narrative: (n) => `${n} said work was mad until March. Maa said work is always mad, and that the biodata would keep. It was not a yes or a no, and both of them knew it.`,
            statDeltas: { mood: -2 },
            people: { [PARENT]: -3 },
          },
        },
      },
    ],
    mid: [
      {
        prompt: (n) => `Raghav sir is retiring for good and offers ${n} first refusal on his oldest clients. Going independent would mean no salary for six months with a home-loan EMI due on the fifth of every one of them. Kiran says, 'Tell me what you want, not what's sensible.'`,
        presenter: MENTOR,
        line: () => "My oldest clients. First refusal is yours. Take your time, but not too much.",
        expiresAfterMin: 540,
        options: [
          { id: "a", label: "Go independent", risk: "medium", hint: "Your own name on the board" },
          { id: "b", label: "Stay and take the top job", risk: "low", hint: "The EMI, paid on time" },
        ],
        defaultOptionId: "b",
        outcomes: {
          a: {
            narrative: (n) => `${n} signed the papers with a borrowed pen. The first office was one room above a xerox shop with a view of a transformer. Raghav sir came to the pooja, looked around, and said, 'It took you long enough.'`,
            statDeltas: { money: -40000, mood: 18, energy: -10 },
            people: { [MENTOR]: 12, [LOVE]: 6 },
            facts: (n) => ({ occupation: "Founder and principal", employer: `${n} & Associates` }),
            effect: { kind: "inspired", days: 1 },
          },
          b: {
            narrative: (n) => `${n} stayed, and moved into Raghav sir's cabin, and kept his terrible table lamp. The salary went up and the EMI went out on the fifth. Some nights the road not taken is very loud.`,
            statDeltas: { money: 10000, mood: 4 },
            people: { [RIVAL]: -6 },
          },
        },
      },
      {
        prompt: (n) => `Kiran's father has been taken to hospital four hours away. The last flight has gone and the highway is under water in three places. Kiran is by the door with the car keys, not asking ${n} for anything.`,
        presenter: LOVE,
        line: () => "They've admitted Appa. The highway's flooded. I have to try.",
        expiresAfterMin: 240,
        options: [
          { id: "a", label: "Drive the flooded highway tonight", risk: "high", hint: "Be there by morning, through the water" },
          { id: "b", label: "Take the first flight at dawn", risk: "low", hint: "Safe, and six hours later" },
        ],
        defaultOptionId: "b",
        outcomes: {
          a: {
            good: {
              narrative: (n) => `${n} drove. Four hours became eight, behind a line of trucks with their hazards on, water up to the door sills. They walked into the ward at dawn. Kiran's father was awake, and said, 'You two look terrible,' and Kiran laughed and cried at once.`,
              statDeltas: { energy: -22, mood: 10 },
              people: { [LOVE]: 20 },
              effect: { kind: "exhausted", days: 1 },
            },
            bad: {
              narrative: (n) => `The car lost the road where the water hid the divider and met it at forty. They were both helped out by truck drivers, alive. ${n}'s shoulder will never quite forgive the night, and neither, entirely, will ${n}.`,
              statDeltas: { health: -30, mood: -12, money: -22000 },
              people: { [LOVE]: 4 },
              healthRisk: 0.1,
              effect: { kind: "bandaged", days: 2 },
            },
            badChance: 0.35,
            fatalChance: 0.1,
            fatalNarrative: (n) => `The underpass looked shallow in the headlights and was not. The water took the car sideways in seconds. A tanker crew pulled Kiran out through the window. They could not reach ${n} in time.`,
          },
          b: {
            narrative: (n) => `They sat up at the dining table until the airport cab came. Kiran's father held on, and was cross that anyone had worried. Kiran did not say, 'We could have been there sooner,' and ${n} heard it anyway.`,
            statDeltas: { mood: -4, energy: -8, money: -9000 },
            people: { [LOVE]: 6 },
          },
        },
      },
      {
        prompt: (n) => `The doctor used the word 'burnout' and then the phrase 'before something gives', and wrote 'BP' twice on the prescription. The biggest contract of the year lands on ${n}'s desk next week.`,
        presenter: "self",
        line: () => "The doctor underlined it twice. And the contract lands on Monday.",
        expiresAfterMin: 480,
        options: [
          { id: "a", label: "Take the month off", risk: "low", hint: "Lose the contract, keep the heart" },
          { id: "b", label: "Push through one more quarter", risk: "medium", hint: "Then rest. Definitely then." },
        ],
        defaultOptionId: "b",
        outcomes: {
          a: {
            narrative: (n) => `${n} handed the contract to the deputy and went home at eleven on a Tuesday. The first week was unbearable. By the third, ${n} was sleeping eight hours and knew the names of the vegetable vendor's children.`,
            statDeltas: { energy: 30, health: 15, mood: 12, money: -22000 },
            people: { [LOVE]: 10 },
            healthRisk: -0.08,
          },
          b: {
            narrative: (n) => `${n} pushed through. The contract was a triumph. The chest pain in the basement parking in March was, the doctor said, 'a warning, not an event', in the tone of someone who has given the same warning before.`,
            statDeltas: { money: 30000, energy: -25, health: -12, mood: -6 },
            people: { [LOVE]: -8 },
            healthRisk: 0.08,
            effect: { kind: "exhausted", days: 2 },
          },
        },
      },
      {
        prompt: (n) => `Vikram takes ${n} to a lunch with cloth napkins and offers a partnership in his firm, with a number that would close the home loan. The catch arrives with the filter coffee: bring two of Raghav sir's oldest clients along.`,
        presenter: RIVAL,
        line: () => "Partner. Your name next to mine. Just bring two clients with you.",
        expiresAfterMin: 420,
        options: [
          { id: "a", label: "Take Vikram's deal", risk: "medium", hint: "The money is real. So is the betrayal." },
          { id: "b", label: "Turn him down", risk: "low", hint: "Walk back to the office" },
        ],
        defaultOptionId: "b",
        outcomes: {
          a: {
            narrative: (n) => `${n} shook on it. The clients came across within the month. Raghav sir sent a single line, 'I see,' and has not written since. The new cabin has a view of the whole city, and ${n} rarely looks at it.`,
            statDeltas: { money: 50000, mood: -8 },
            people: { [MENTOR]: -30, [RIVAL]: 20, [LOVE]: -5 },
            facts: () => ({ occupation: "Partner", employer: "Malhotra & Partners" }),
          },
          b: {
            narrative: (n) => `${n} finished the coffee, thanked Vikram for lunch, and took an auto back. Raghav sir heard about it by Thursday, as he hears everything, and left a box of Mysore pak on the desk with no note.`,
            statDeltas: { mood: 9 },
            people: { [MENTOR]: 12, [RIVAL]: -15 },
          },
        },
      },
      {
        prompt: (n) => `The onsite posting is finally ${n}'s: two years abroad, the salary in a currency that makes the EMI look small. Maa fell in the bathroom last month and told nobody for a week. Kiran says, 'I'll go wherever. But decide with your eyes open.'`,
        presenter: "letter",
        line: () => "Offer letter: two years onsite, relocation paid. Reply within the week.",
        expiresAfterMin: 480,
        options: [
          { id: "a", label: "Take the onsite posting", risk: "medium", hint: "Once in a career" },
          { id: "b", label: "Stay, and move Maa in", risk: "low", hint: "Smaller salary, a fuller house" },
        ],
        defaultOptionId: "a",
        outcomes: {
          a: {
            narrative: (n) => `${n} went. The work was the best of a lifetime and the money cleared half the loan. Maa learned video calls and held the phone too close, so that for two years ${n} mostly spoke to her forehead. She said she was fine every single time.`,
            statDeltas: { money: 90000, mood: 4, social: -8 },
            people: { [PARENT]: -14, [LOVE]: 4 },
          },
          b: {
            narrative: (n) => `${n} turned it down and felt sick for a day. Then Maa arrived with four steel dabbas and a pressure cooker of her own, took over the kitchen in an afternoon, and the flat began to smell like every home ${n} had ever missed.`,
            statDeltas: { mood: 14, social: 10, energy: -4 },
            people: { [PARENT]: 16, [LOVE]: 6 },
          },
        },
      },
      {
        prompt: (n) => `A matured policy nobody remembered has paid ${n} two lakh. A cousin in real estate has a 'sure thing': a plot on the ring road, doubling in two years, and he needs exactly that much by Friday.`,
        presenter: "phone",
        line: () => "Bhai, plot on the ring road. Sure thing. I need two lakh by Friday.",
        expiresAfterMin: 480,
        options: [
          { id: "a", label: "Invest with the cousin", risk: "medium", hint: "Double it or lose it" },
          { id: "b", label: "Put it in a fixed deposit", risk: "low", hint: "Dull and certain" },
          { id: "c", label: "Spend half on a trip with Kiran", risk: "low", hint: "Somewhere with no signal" },
        ],
        defaultOptionId: "b",
        outcomes: {
          a: {
            good: {
              narrative: (n) => `Against all reason, the ring road came through. The plot sold in eighteen months to a man who paid by cheque. The cousin has not stopped mentioning it at weddings, and ${n} lets him.`,
              statDeltas: { money: 350000, mood: 14 },
              effect: { kind: "inspired", days: 1 },
            },
            bad: {
              narrative: (n) => `The plot turned out to have three owners and a court date. The cousin is 'sorting it out' and not answering his phone. Family functions have become a matter of standing on opposite sides of the buffet.`,
              statDeltas: { mood: -15 },
              people: { [PARENT]: -4 },
            },
            badChance: 0.5,
          },
          b: {
            narrative: (n) => `${n} put it in a fixed deposit and received, in return, a printed receipt. It was the most sensible thing ${n} had done in a decade and it felt like nothing at all.`,
            statDeltas: { money: 200000, mood: 4 },
          },
          c: {
            narrative: (n) => `They went to the hills, to a homestay with one bar of signal on the roof, and stayed three weeks instead of two. ${n} came back with half the money, a sunburnt nose, and Kiran's handwriting all through the guidebook.`,
            statDeltas: { money: 100000, mood: 18, energy: 15 },
            people: { [LOVE]: 14 },
          },
        },
      },
    ],
    late: [
      {
        prompt: (n) => `A young firm from Gurugram offers to buy out the practice. The number is good. The email ends: 'We would of course keep ${n}'s name on the board for the first year.'`,
        presenter: "letter",
        line: () => "A buyout offer. Fair price. Your name stays on the board for a year.",
        expiresAfterMin: 540,
        options: [
          { id: "a", label: "Sell and retire", risk: "low", hint: "The number is good" },
          { id: "b", label: "Stay on, three days a week", risk: "low", hint: "Not yet" },
        ],
        defaultOptionId: "b",
        outcomes: {
          a: {
            narrative: (n) => `${n} signed. They took the name off the board in eleven months, not twelve. Kiran bought a second cane chair for the balcony, and it turns out that a Tuesday with nothing in it is a thing a person can learn to like.`,
            statDeltas: { money: 225000, energy: 15, mood: 3 },
            people: { [LOVE]: 8 },
            facts: () => ({ occupation: "Retired" }),
          },
          b: {
            narrative: (n) => `${n} wrote back: 'Thank you, no.' The young firm sent a box of dry fruits anyway. The work goes slower now and is better for it, and the new ones have started asking ${n} the questions they are afraid to ask each other.`,
            statDeltas: { money: 20000, mood: 9, energy: -6 },
          },
        },
      },
      {
        prompt: (n) => `The cardiologist lays it out for ${n}: three blocked arteries. A bypass with a real chance of not waking up, or tablets and 'taking things very gently from now on'. Kiran is holding ${n}'s hand hard enough to hurt.`,
        presenter: LOVE,
        line: () => "Whatever you choose, I'm here. But choose with me in the room.",
        expiresAfterMin: 480,
        options: [
          { id: "a", label: "Have the bypass", risk: "high", hint: "A risk now for more good years" },
          { id: "b", label: "Manage it with tablets", risk: "low", hint: "Smaller days, safer ones" },
        ],
        defaultOptionId: "b",
        outcomes: {
          a: {
            good: {
              narrative: (n) => `${n} woke up to Kiran asleep in the attendant's chair with a newspaper over their face. Six weeks later ${n} walked the whole lake path without stopping, and stood at the end of it for a long time.`,
              statDeltas: { health: 25, energy: -15, mood: 12, money: -60000 },
              people: { [LOVE]: 8 },
              healthRisk: -0.25,
            },
            bad: {
              narrative: (n) => `There were complications. ${n} was in the ICU for a week and the ward for a month, and came home thinner and slower, with a long scar and a walking stick. Alive, the surgeon pointed out, which was the deal.`,
              statDeltas: { health: -25, energy: -20, mood: -10, money: -90000 },
              healthRisk: 0.1,
              effect: { kind: "bandaged", days: 2 },
            },
            badChance: 0.3,
            fatalChance: 0.12,
            fatalNarrative: (n) => `${n} squeezed Kiran's hand, made a joke about the hospital gown, and was wheeled through the doors. The surgeon came out at four with her cap in her hands. There had been a real chance, she had said, and there had.`,
          },
          b: {
            narrative: (n) => `${n} chose the tablets. The days are smaller now: one flight of stairs, no ghee, no lake path in the summer heat. Kiran has stopped watching ${n} breathe at night, mostly.`,
            statDeltas: { mood: -4, energy: -5 },
            healthRisk: 0.03,
          },
        },
      },
      {
        prompt: (n) => `Vikram Malhotra is in the cardiac ward at the city hospital. He has asked, through his daughter, whether ${n} would come. Forty years of unsigned kaju katli, and this.`,
        presenter: "phone",
        line: () => "Uncle, Papa is asking for you. He won't say why. Will you come?",
        expiresAfterMin: 420,
        options: [
          { id: "a", label: "Go and see him", risk: "low", hint: "Say it, whatever it is" },
          { id: "b", label: "Send flowers and a note", risk: "low", hint: "Keep it at arm's length" },
        ],
        defaultOptionId: "a",
        outcomes: {
          a: {
            narrative: (n) => `${n} went. Vikram was very small in the bed and still had the smile. 'You were always better than me,' he said. 'I just stood nearer the door.' They talked until visiting hours ended. He died that Friday.`,
            statDeltas: { mood: 12, social: 10 },
            people: { [RIVAL]: 45 },
          },
          b: {
            narrative: (n) => `${n} sent flowers and spent an hour choosing the words on the card. His daughter rang a fortnight later to say thank you, and that it had come a day too late. ${n} keeps the florist's receipt in the desk and has not thrown it away.`,
            statDeltas: { mood: -8 },
            people: { [RIVAL]: 5 },
            effect: { kind: "heartbroken", days: 2 },
          },
        },
      },
      {
        prompt: (n) => `Raghav sir's granddaughter has started at the firm and is making every mistake ${n} made at twenty-two, with the same expression. She asks, very formally, for an hour a week.`,
        presenter: "self",
        line: () => "She asked for an hour a week. Very formally. Just like I once did.",
        expiresAfterMin: 480,
        options: [
          { id: "a", label: "Take her on", risk: "low", hint: "An hour a week, probably more" },
          { id: "b", label: "Recommend a course", risk: "low", hint: "Keep the afternoons" },
        ],
        defaultOptionId: "a",
        outcomes: {
          a: {
            narrative: (n) => `The hour became two. She argues, which Raghav sir never allowed, and ${n} finds they like it. Last week ${n} circled one line of her work and wrote 'this' beside it, and only afterwards realised whose handwriting that was.`,
            statDeltas: { mood: 15, social: 12, energy: -6 },
            people: { [MENTOR]: 10 },
            effect: { kind: "inspired", days: 1 },
          },
          b: {
            narrative: (n) => `${n} sent her a link to a course. She thanked ${n} politely and has not asked again. She is very good. Someone else will get to say they taught her.`,
            statDeltas: { mood: -4, energy: 4 },
          },
        },
      },
      {
        prompt: (n) => `Tanvi, seventy and unrepentant, has booked two places on the trek up to the mountain shrine 'one last time'. The forecast says snow above the last village by afternoon. She is already holding ${n}'s walking stick.`,
        presenter: FRIEND,
        line: () => "Two places booked. The shrine, one last time. Don't look at the forecast.",
        expiresAfterMin: 300,
        options: [
          { id: "a", label: "Make the climb with her", risk: "high", hint: "One more sunrise from the top" },
          { id: "b", label: "Wait for her at the base camp", risk: "low", hint: "Hot chai, and worry" },
        ],
        defaultOptionId: "b",
        outcomes: {
          a: {
            good: {
              narrative: (n) => `They reached the shrine in thin sun with the bells going, both of them wheezing and laughing. Tanvi pointed down at the tiny road and said, 'We came up a ghat in the rain once.' They were back in the village an hour before the snow.`,
              statDeltas: { mood: 25, social: 20, energy: -15 },
              people: { [FRIEND]: 15 },
              effect: { kind: "inspired", days: 1 },
            },
            bad: {
              narrative: (n) => `The weather came in early. ${n} slipped on the wet steps below the last village and was carried down by porters, wrapped in a blanket with a twisted knee. Kiran did not shout on the phone, which was how ${n} knew how bad it had sounded.`,
              statDeltas: { health: -22, mood: -6, energy: -15, money: -15000 },
              people: { [FRIEND]: 6, [LOVE]: -6 },
              healthRisk: 0.1,
              effect: { kind: "bandaged", days: 2 },
            },
            badChance: 0.4,
            fatalChance: 0.12,
            fatalNarrative: (n) => `The snow came early above the last village, and the thin air was too much for a tired heart. The porters reached them within the hour. Tanvi was holding ${n}'s hand, on the same kind of mountain road they had first ridden up at twenty-two.`,
          },
          b: {
            narrative: (n) => `${n} sat in the tea stall at the base camp and watched the path until it went into cloud. Tanvi came down soaked and triumphant and said ${n} had missed everything. They shared the flask of chai anyway.`,
            statDeltas: { mood: -2, social: 8 },
            people: { [FRIEND]: 2 },
          },
        },
      },
    ],
  },

  narration: {
    sleep: [
      "The cooker next door will whistle at six, and sleep comes anyway.",
      "A deep, dreamless stretch of dark under the ceiling fan, the kind that does not happen often enough.",
      "The koel starts before the alarm does. {n} turns over and steals another hour.",
    ],
    eat: [
      "{n} eats without hurrying for once, and notices the food.",
      "A meal taken a little too fast, with one eye on the clock and one hand on the phone.",
      "Something hot off the tawa, something simple, and ten minutes of looking out of the window.",
    ],
    work: [
      "Head down, the hours going by in the particular silence of people concentrating.",
      "{n} finds the thread of it after the eleven o'clock chai and does not look up until the light has changed.",
      "A long stretch of small decisions, most of them right.",
    ],
    commute: [
      "The metro slides over the traffic with the whole city spread out below the window.",
      "{n} stands the whole way, reading a stranger's newspaper over a shoulder.",
      "Rain on the auto's plastic flap, a meter that may or may not be working, and the same signal as every other day.",
    ],
    exercise: [
      "It hurts in the way that means it is working.",
      "{n} is out of breath in four minutes and grinning in ten.",
      "Sweat, effort, and the clean tiredness that comes after.",
    ],
    socialize: [
      "The talk goes everywhere and settles nowhere, which is the point of it.",
      "{n} laughs properly, the kind that leaves the ribs sore.",
      "Nobody checks the time until the chai-wallah starts stacking glasses.",
    ],
    leisure: [
      "An hour with nothing owed to anyone.",
      "{n} loses track of time, pleasantly, on purpose.",
      "The quiet part of the day, kept for no reason except that it is good.",
    ],
    hygiene: [
      "The geyser behaves, and the day starts clean.",
      "{n} takes five extra minutes under the water and counts it as a decision.",
      "A face in the mirror that will do.",
    ],
    chores: [
      "The small, dull work of keeping a life in order.",
      "{n} finds, behind the steel almirah, three things thought lost for good.",
      "It does not take as long as the dreading of it did.",
    ],
    shopping: [
      "The sabzi cart is nearly empty; the best of it is cheap and slightly bruised.",
      "{n} comes away with everything on the list and a free bunch of coriander.",
      "A slow walk between stalls, a cloth bag getting heavier.",
    ],
    study: [
      "The words start to hold still on the page.",
      "{n} reads the same paragraph three times and then, suddenly, has it.",
      "A quiet room, a tube light, and the slow pleasure of understanding something.",
    ],
    rest: [
      "{n} sits down for a minute and stays for an hour.",
      "Nothing happens, at length, and it is exactly what was needed.",
      "Eyes closed, not asleep, the fan ticking overhead, letting the day settle.",
    ],
  },

  recap: {
    early: {
      headline: (n, days) => `${days} days of ${n} finding a foothold`,
      filler: [
        { title: "The metro, the office, the metro", text: (n) => `${n} kept turning up, which at this stage is most of the job.` },
        { title: "Coffees at Kaapi Katte", text: (n) => `Kiran has started pouring ${n}'s filter coffee before it is asked for.` },
        { title: "Tanvi, unannounced", text: () => `She arrived twice with a plan and once with a carrom board. Nobody asked about the carrom board.` },
      ],
      memory: (n) => `${n} is settling into the city: long days at work, coffees at Kiran's counter, Tanvi in and out of the PG, Maa on Sundays.`,
    },
    mid: {
      headline: (n, days) => `${days} days of the climb, and what it is costing ${n}`,
      filler: [
        { title: "Late again", text: (n) => `${n} was home after nine more nights than not.` },
        { title: "A note on the fridge", text: () => `Kiran's handwriting, getting shorter each time.` },
        { title: "Tuesdays with Raghav sir", text: (n) => `He still reads everything twice, and still tells ${n} the truth.` },
      ],
      memory: (n) => `${n} is carrying a great deal: the work is good, the hours are not, and Kiran and Maa have both started to say so.`,
    },
    late: {
      headline: (n, days) => `${days} quiet days for ${n}`,
      filler: [
        { title: "Three days a week", text: (n) => `${n} went in, taught more than worked, and came home before dark.` },
        { title: "The lake walk", text: () => `Slower than it used to be, and stopped more often to look.` },
        { title: "Evenings with Kiran", text: () => `The radio, the balcony plants, and an argument about salt that is now in its fifth decade.` },
      ],
      memory: (n) => `${n}'s days are slower now: a little work, the lake walk, long evenings with Kiran.`,
    },
  },

  obituary: (c) => {
    const { name, age, phase, facts } = c;
    const goal = facts.goals[0] ?? "Live well";
    const opening = {
      early: `${name} of ${facts.city} has died at ${age}, with almost everything still ahead.`,
      mid: `${name} of ${facts.city} has died at ${age}, in the middle of things.`,
      late: `${name} of ${facts.city} has died at ${age}, after a long life lived mostly within one metro line of the same lake.`,
    }[phase];
    const work =
      facts.occupation === "Retired"
        ? `${name} spent a working life in this city and retired with the name still on the board.`
        : `${name} was a ${lower(facts.occupation)}${facts.employer ? ` at ${facts.employer}` : ""}, and was known for getting it right by noon rather than wrong by midnight.`;
    const partnerLine = c.partner
      ? `${name} is survived by ${c.partner}, who poured the first coffee of every morning and who waited up.`
      : `${name} never did work up the nerve to answer the note on the back of the bill from Kaapi Katte.`;
    const friendLine = c.friend
      ? `${c.friend}, friend of a lifetime, says there was always a plan, and that ${name} went along with more of them than was wise.`
      : "";
    const mended = c.reconciled ? "Old quarrels were mended before the end." : "";
    const home = `${name} came to this city with one suitcase and a tiffin packed by Maa, and never stopped calling home on Sundays at ten.`;
    return {
      headline: {
        early: `${name}, ${age}: just getting started`,
        mid: `${name}, ${age}: gone in the middle of the climb`,
        late: `${name}, ${age}: a life within one metro line of the lake`,
      }[phase],
      obituary: [
        opening,
        c.causeDescription,
        work,
        home,
        partnerLine,
        friendLine,
        mended,
        `${name} wanted, in ${name}'s own words, to ${lower(goal)}.`,
        "Friends are asked to walk the lake path at dusk, to stop for one filter coffee on the way, and to watch the city lights come on for a while.",
      ]
        .filter(Boolean)
        .join(" "),
      legacyHook:
        c.decisionsMade > 0
          ? `${name} left a sketchbook with the last third of its pages empty, and a note inside the cover: 'Your turn.'`
          : `${name} left a sketchbook nobody had ever been shown, every page of it full.`,
      emptyHighlight: {
        title: "A room in a PG",
        text: "Where it started: one suitcase, a bucket bath, and the neighbour's pressure cooker whistling at six in the morning.",
      },
      defaultRisk: "Coming to the city with one suitcase and no plan B",
    };
  },
};
