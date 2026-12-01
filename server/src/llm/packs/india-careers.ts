import type { Profession } from "@sim/shared";
import type { Career } from "./types";
import { first } from "./types";

/**
 * Starter professions for the India pack: the "early" phase told five more ways.
 * The same five people appear in every one of them, in the roles that world gives them.
 * The designer is the pack's own arc and is not repeated here. All money is in rupees.
 */

const MENTOR = "Raghav Iyer";
const FRIEND = "Tanvi Deshpande";
const LOVE = "Kiran Rao";
const RIVAL = "Vikram Malhotra";
const PARENT = "Maa";

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

// ---------------------------------------------------------------------------
// Student
// ---------------------------------------------------------------------------

const student: Career = {
  track: {
    employer: "Sahyadri Institute of Engineering",
    workplace: "campus",
    workScene: "library_study",
    jobs: { early: "Second-year engineering student", mid: "Engineering manager", late: "Visiting faculty, three days a week" },
    sideGig: "evening tuitions for two Class 10 boys",
    bigJob: "the mid-semester exams",
    firstWin: "Name on the department notice board, third from the top",
  },
  home: "Half of a two-seater hostel room, the half by the window",
  backstory: (c) =>
    `${c.name} is ${c.age} and in the second year at the Sahyadri Institute of Engineering in ${c.city}, sharing a hostel room with ${first(FRIEND)} Deshpande and a ceiling fan that has two speeds, off and helicopter. ${c.background} ` +
    `The money from home arrives on the first of the month and is mostly gone by the twentieth. ${PARENT} calls every Sunday at ten and asks about food first and marks second. ` +
    `Professor ${first(MENTOR)} Iyer teaches the one subject everyone fears, reads every answer sheet twice, and has never been known to give full marks. ${first(RIVAL)} Malhotra, the class topper, sits in the first row and lends his notes to nobody. ` +
    `The canteen runs on credit and on ${first(LOVE)}, who keeps the counter, knows who has not eaten since morning, and writes it all down in a long blue register. ` +
    `Evenings are for ${lower(c.interest)} when the assignments allow, which is less often than the prospectus promised. There are exams in six weeks, a college fest in five, and an idea for a startup that ${first(FRIEND)} will not stop talking about. ${c.name} wants to find out what they are actually good at before somebody else decides it for them.`,
  routines: (c) => ["Cutting chai and a bun-maska on canteen credit", `${c.interest} when the assignments allow`, "Maa's call on Sunday at ten"],
  goals: (c) => [c.ambitious ? "Finish in the top ten of the batch" : "Get through the semester without a backlog", "Find out what they are actually good at"],
  fears: ["Failing a paper and having to tell Maa", "Being ordinary at the one thing they came here for"],
  npcs: [
    { name: MENTOR, role: "colleague", affinity: 15, summary: "Professor of the subject everyone fears. Reads every answer sheet twice, gives full marks to nobody." },
    { name: FRIEND, role: "friend", affinity: 70, summary: "Hostel roommate. Has a scooty, a startup idea a week, and no fear of deadlines." },
    { name: LOVE, role: "other", affinity: 25, summary: "Runs the canteen counter. Keeps everyone's credit in a long blue register." },
    { name: RIVAL, role: "rival", affinity: -15, summary: "Class topper. First row, perfect notes, lends them to nobody." },
    { name: PARENT, role: "family", affinity: 75, summary: "Calls every Sunday at ten. Asks about food first, marks second." },
  ],
  days: [
    // Lecture day
    [
      [390, "sleep", "the hostel", "home_bedroom_sleep", "", ["…the fan is on helicopter again…"]],
      [30, "hygiene", "the hostel", "home_bathroom_hygiene", "Queue for the one working geyser", ["Fourth in line. Could be worse."]],
      [30, "eat", "the hostel mess", "home_kitchen_eat", "Upma at the mess, again", ["Upma on Monday. Upma on every day ending in y."]],
      [30, "commute", "the campus road", "commute_transit", "The long walk past the workshop", ["If I walk fast I get a back bench."]],
      [240, "study", "{employer}", "WORK", "Lectures, back to back", ["Raghav sir said 'trivially'. Nothing about this is trivial.", "Vikram has already filled three pages."], [MENTOR, RIVAL]],
      [45, "eat", "the canteen", "cafe_social", "Bun-maska on credit at Kiran's counter", ["Kiran wrote it in the register without asking.", "I'll clear the tab on the first. Probably."], [LOVE]],
      [195, "study", "{employer}", "WORK", "Lab practical, readings that won't match", ["The multimeter is lying. Or I am.", "Three more readings and we can go."], [FRIEND]],
      [60, "socialize", "the canteen", "cafe_social", "Cutting chai on the canteen steps", ["Tanvi has a new startup idea. That's four this month."], [FRIEND]],
      [30, "commute", "the campus road", "commute_transit", "", ["The hostel lights are coming on."]],
      [60, "eat", "the hostel mess", "home_kitchen_eat", "Dal, rice and a papad if you are early", ["I was not early."]],
      [180, "study", "the hostel", "library_study", "Assignment due at nine tomorrow", ["Start with question one. Just question one.", "Why is the whole wing so quiet tonight?"]],
      [60, "leisure", "the hostel", "home_living_leisure", "Half an episode on a cracked phone", ["This is the only hour that's mine."]],
      [90, "sleep", "the hostel", "home_bedroom_sleep", "", ["…did I write my roll number?…"]],
    ],
    // Library day
    [
      [420, "sleep", "the hostel", "home_bedroom_sleep", "", ["…five more minutes…"]],
      [30, "hygiene", "the hostel", "home_bathroom_hygiene", "", ["Cold water. Character building."]],
      [30, "eat", "the hostel mess", "home_kitchen_eat", "Poha and sweet tea", ["The mess uncle gave me extra sev."]],
      [180, "study", "{employer}", "WORK", "Tutorial with Raghav sir", ["He's going to call on me. I can feel it.", "I actually knew that one."], [MENTOR]],
      [60, "eat", "the canteen", "restaurant_eat", "A full thali, a rare luxury", ["Month-end thali. I'll regret this on the twenty-fifth."], [LOVE]],
      [240, "study", "the library", "library_study", "Library, third floor, the table by the fan", ["Okay, this is starting to click.", "Read that line three times."]],
      [90, "exercise", "the hostel ground", "park_walk", "Tennis-ball cricket, wing against wing", ["One over. Give me one over."], [FRIEND]],
      [30, "hygiene", "the hostel", "home_bathroom_hygiene", "", ["Red dust everywhere."]],
      [60, "eat", "the hostel mess", "home_kitchen_eat", "Egg curry night", ["The one night nobody skips the mess."]],
      [150, "study", "the hostel", "library_study", "Group study that is mostly Tanvi talking", ["We've done two problems in an hour.", "She explains it better than the book."], [FRIEND]],
      [45, "leisure", "the hostel", "home_living_leisure", "A call home from the corridor", ["Yes Maa, I ate. Yes, properly."], [PARENT]],
      [105, "sleep", "the hostel", "home_bedroom_sleep", "", ["…integration by parts…"]],
    ],
    // Sunday and the fest committee
    [
      [480, "sleep", "the hostel", "home_bedroom_sleep", "", ["…no alarm. Bliss…"]],
      [30, "hygiene", "the hostel", "home_bathroom_hygiene", "Hot water, because everyone else is asleep", ["Sunday's one true gift."]],
      [45, "eat", "the hostel mess", "home_kitchen_eat", "Sunday masala dosa", ["Worth getting out of bed for."]],
      [60, "chores", "the hostel", "home_chores", "A bucket of laundry on the terrace", ["How do I own this many grey socks?"]],
      [165, "study", "the library", "library_study", "Backlog of three weeks of notes", ["My own handwriting is a stranger to me."]],
      [60, "eat", "the canteen", "restaurant_eat", "Veg biryani, Sunday special", ["Kiran saved me a plate."], [LOVE]],
      [180, "socialize", "the canteen", "cafe_social", "Fest committee meeting that will not end", ["Why did I say I'd handle sponsorship?", "Tanvi volunteered me. Again."], [FRIEND]],
      [60, "shopping", "the stationery shop", "shop_groceries", "Graph paper, pens and Maggi", ["Forty rupees for a pen. Daylight robbery."]],
      [60, "eat", "the hostel", "home_kitchen_eat", "Kettle Maggi on the window sill", ["The official food of the last week of the month."]],
      [120, "study", "the hostel", "library_study", "Reading ahead, for once", ["Look at me, ahead of the syllabus."]],
      [90, "leisure", "the hostel", "home_living_leisure", "Music through one working earphone", ["Monday is tomorrow's problem."]],
      [90, "sleep", "the hostel", "home_bedroom_sleep", "", ["…eight-thirty lecture…"]],
    ],
  ],
  notable: [
    { title: () => "Raghav sir read an answer aloud to the class", text: (n) => `It was ${n}'s answer. He did not say whose it was, and ${n} has not stopped smiling at the desk since.`, importance: 3, statDeltas: { mood: 9 } },
    { title: () => "The mess fees went up", text: (n) => `The notice went up beside the menu, and ${n} did the sums twice on the back of a lab record.`, importance: 2, statDeltas: { money: -600, mood: -4 } },
    { title: () => "Kiran struck a line through the canteen tab", text: (n) => `Kiran said the register had 'made a mistake' in ${n}'s favour, and would not hear another word about it.`, importance: 2, statDeltas: { mood: 6, social: 4, money: 150 } },
    { title: () => "Vikram would not share the notes", text: (n) => `Vikram said he hadn't made any, with the file sticking out of his bag, and ${n} copied the board from memory until midnight.`, importance: 2, statDeltas: { mood: -6, energy: -4 } },
    { title: (t) => t.firstWin, text: (n) => `${n} took a photograph of the notice board and sent it to Maa before telling anyone in the hostel.`, importance: 3, statDeltas: { mood: 12 } },
  ],
  crossroads: [
    {
      prompt: (n, t) => `The college fest falls four days before ${t.bigJob}. Tanvi has put ${n} down for the dance team, the sponsorship desk and the closing night, and rehearsals run until one every morning.`,
      presenter: FRIEND,
      line: () => "Fest week comes once a year. The exam comes every semester. Say yes!",
      expiresAfterMin: 420,
      options: [
        { id: "a", label: "Go all in on the fest", risk: "medium", hint: "A week to remember, and four days to study" },
        { id: "b", label: "Do the dance, skip the rest", risk: "low", hint: "Half the fun, most of the sleep" },
        { id: "c", label: "Stay in the library all week", risk: "low", hint: "Safe marks, and music through the wall" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `${n} danced, begged a shoe shop for sponsorship and lost a voice by closing night. Then came four days of black coffee and Tanvi's flash cards, and somehow the papers went fine. Nobody can explain it.`,
            statDeltas: { mood: 18, social: 16, energy: -16 },
            people: { [FRIEND]: 10 },
            effect: { kind: "inspired", days: 1 },
          },
          bad: {
            narrative: (n) => `The fest was glorious. The first paper was not. ${n} stared at question three for twenty minutes with the closing-night song still going round, and wrote something that was mostly hope.`,
            statDeltas: { mood: -8, social: 14, energy: -20 },
            people: { [FRIEND]: 8, [MENTOR]: -5 },
            effect: { kind: "exhausted", days: 1 },
          },
          badChance: 0.45,
        },
        b: {
          narrative: (n) => `${n} did the dance and nothing else, and was back at the desk by ten each night with glitter still in the textbook. The team came second. The papers went the way papers go when you have slept.`,
          statDeltas: { mood: 10, social: 9, energy: -6 },
          people: { [FRIEND]: 4 },
        },
        c: {
          narrative: (n) => `${n} spent fest week on the third floor of the library, listening to the bass come up through the floor. The marks were good. Tanvi brought back a paper crown from closing night and left it on ${n}'s pillow without a word.`,
          statDeltas: { mood: -5, social: -8, energy: 6 },
          people: { [FRIEND]: -5, [MENTOR]: 4 },
        },
      },
    },
    {
      prompt: (n) => `Tanvi's latest idea is a tiffin service for the hostels that the mess forgot, and for once it is not a bad one. She wants ${n} as co-founder, which means the next two months of evenings and most of the lectures.`,
      presenter: FRIEND,
      line: () => "Two months. If it flops we go back to being students. Co-founder?",
      expiresAfterMin: 480,
      options: [
        { id: "a", label: "Become her co-founder", risk: "medium", hint: "A real thing of your own, and an attendance problem" },
        { id: "b", label: "Help on weekends only", risk: "low", hint: "A hand in it, and your grades intact" },
        { id: "c", label: "Tell her to wait for the holidays", risk: "low", hint: "Sensible, and she will remember" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `Sixty tiffins a night by the third week, packed on the hostel terrace with the wing's help. ${n} missed a great many lectures and learned more about cash flow than the syllabus will ever teach. There is real money in the biscuit tin.`,
            statDeltas: { money: 2800, mood: 14, energy: -15, social: 8 },
            people: { [FRIEND]: 12, [MENTOR]: -4 },
            effect: { kind: "inspired", days: 1 },
          },
          bad: {
            narrative: (n) => `The cook quit in week two and the warden found the gas stove on the terrace. ${n} and Tanvi refunded forty students from their own pockets, and the attendance sheet now has a red line beside ${n}'s name.`,
            statDeltas: { money: -1500, mood: -10, energy: -12 },
            people: { [FRIEND]: 6, [MENTOR]: -8 },
          },
          badChance: 0.4,
        },
        b: {
          narrative: (n) => `${n} took the Saturday and Sunday shifts: chopping, packing, running tiffins up four floors. It paid a little and cost very little, and Tanvi calls ${n} 'the weekend partner' with only slight reproach.`,
          statDeltas: { money: 700, mood: 5, energy: -6, social: 5 },
          people: { [FRIEND]: 4 },
        },
        c: {
          narrative: (n) => `${n} said to wait for the summer. Tanvi nodded and started without anyone, and by the time the holidays came she had a partner from the third year and no room for another.`,
          statDeltas: { mood: -4, energy: 4 },
          people: { [FRIEND]: -7 },
        },
      },
    },
    {
      prompt: (n, t) => `Maa has let slip that this month's money is late because of a repair to the roof at home. A coaching centre near the gate needs someone for ${t.sideGig}, six to eight, five days a week.`,
      presenter: PARENT,
      line: () => "Beta, the money will be a few days late. You're eating properly, no?",
      expiresAfterMin: 420,
      options: [
        { id: "a", label: "Take the evening tuitions", risk: "low", hint: "Your own money, and two fewer hours a day" },
        { id: "b", label: "Ask Maa to send it anyway", risk: "low", hint: "Easy for you, harder at home" },
        { id: "c", label: "Stretch the month on canteen credit", risk: "medium", hint: "Say nothing, eat less" },
      ],
      defaultOptionId: "a",
      outcomes: {
        a: {
          narrative: (n) => `${n} took the tuitions. The two boys are hopeless at algebra and very funny about it, and the envelope at the end of the month was the first money ${n} has ever earned. Maa was told afterwards and was quiet on the phone for a moment.`,
          statDeltas: { money: 2200, energy: -9, mood: 8 },
          people: { [PARENT]: 6 },
        },
        b: {
          narrative: (n) => `${n} asked. The money came in two days, as it always would have, and Maa said the roof could wait until after the rains. It rained that week.`,
          statDeltas: { money: 2500, mood: -6 },
          people: { [PARENT]: -2 },
        },
        c: {
          good: {
            narrative: (n) => `${n} said nothing and lived on bun-maska and Kiran's patience for two weeks. The money came on the eighteenth. The tab took most of it, and Kiran rounded it down without being asked.`,
            statDeltas: { hunger: -10, mood: -2 },
            people: { [LOVE]: 5 },
          },
          bad: {
            narrative: (n) => `Two weeks of one meal a day ended with ${n} dizzy in the lab and sent to the health centre, where the doctor wrote 'eat' on the prescription and underlined it. Tanvi rang Maa herself.`,
            statDeltas: { hunger: -18, health: -8, mood: -8, energy: -10 },
            people: { [PARENT]: -3, [FRIEND]: 4 },
            effect: { kind: "exhausted", days: 1 },
          },
          badChance: 0.4,
        },
      },
    },
    {
      prompt: (n) => `The exam centre for tomorrow's paper has been moved across the city, the first bus reaches too late, and it has been raining since evening. Vikram is leaving at five on his cousin's motorbike and, remarkably, offers ${n} the pillion seat. There is one helmet.`,
      presenter: RIVAL,
      line: () => "I leave at five on the bike. One helmet, and it's mine. Coming or not?",
      expiresAfterMin: 360,
      options: [
        { id: "a", label: "Ride pillion through the rain", risk: "high", hint: "There on time, no helmet, on a wet highway" },
        { id: "b", label: "Share an auto at four with the wing", risk: "low", hint: "Costly, slow, and dry" },
        { id: "c", label: "Go tonight and sleep at the bus stand", risk: "medium", hint: "Certain to be there, certain to be tired" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `They were soaked to the skin and forty minutes early. Vikram bought two teas at the gate without a word and they drank them shivering under a tin roof. The paper went well. Neither of them will ever mention the tea.`,
            statDeltas: { mood: 10, energy: -10, social: 5 },
            people: { [RIVAL]: 10 },
          },
          bad: {
            narrative: (n) => `The bike went from under them at a flooded speed-breaker. Vikram got up. ${n} did too, eventually, with a gashed knee and a wrist that would not hold a pen, and wrote the paper left-handed with an invigilator's handkerchief round it.`,
            statDeltas: { health: -26, mood: -12, energy: -15, money: -1200 },
            people: { [RIVAL]: 5 },
            healthRisk: 0.08,
            effect: { kind: "bandaged", days: 2 },
          },
          badChance: 0.4,
          fatalChance: 0.08,
          fatalNarrative: (n) => `A water tanker pulled out of a side road on the highway without lights, in the rain, at ten past five. Vikram had the helmet. ${n} did not, and the seat with ${n}'s roll number on it stayed empty all morning.`,
        },
        b: {
          narrative: (n) => `Five of them folded into one auto at four in the morning with a driver who charged double and sang the whole way. They arrived damp, poorer and on time, and ${n} wrote a decent paper with a stranger's umbrella under the desk.`,
          statDeltas: { money: -350, energy: -8, mood: 5, social: 6 },
          people: { [FRIEND]: 3 },
        },
        c: {
          narrative: (n) => `${n} took the last bus the night before and revised under a tube light at the bus stand, between a tea seller and a sleeping dog. There was no chance of being late. There was also no chance of sleep.`,
          statDeltas: { energy: -18, mood: -3 },
          effect: { kind: "exhausted", days: 1 },
        },
      },
    },
    {
      prompt: (n) => `The group project is due on Monday and the group is, in practice, ${n}. Vikram's section is one heading and a borrowed diagram. He would like his name on the title slide all the same, and has a way of asking that sounds like a favour to ${n}.`,
      presenter: RIVAL,
      line: () => "Just put my name on the slide, yaar. I'll explain my part in the viva.",
      expiresAfterMin: 420,
      options: [
        { id: "a", label: "Do Vikram's share yourself", risk: "low", hint: "A finished project and a lost weekend" },
        { id: "b", label: "Tell Raghav sir who did what", risk: "medium", hint: "Fair, and awkward for a semester" },
        { id: "c", label: "Give Vikram one night to deliver", risk: "low", hint: "A deadline of your own, and a spare plan" },
      ],
      defaultOptionId: "c",
      outcomes: {
        a: {
          narrative: (n) => `${n} wrote Vikram's section between Saturday midnight and Sunday's first tea, and it was the best part of the report. He presented it on Monday as though he had met it before. The group got an A minus, and ${n} got a headache.`,
          statDeltas: { energy: -16, mood: -4 },
          people: { [RIVAL]: 4, [MENTOR]: 3 },
          effect: { kind: "exhausted", days: 1 },
        },
        b: {
          good: {
            narrative: (n) => `${n} handed in a contribution sheet with the report, plainly filled. Raghav sir read it twice, asked Vikram three questions he could not answer, and marked the group separately. Nobody spoke on the way out. It felt, all the same, like fresh air.`,
            statDeltas: { mood: 9, social: -5 },
            people: { [RIVAL]: -12, [MENTOR]: 8 },
          },
          bad: {
            narrative: (n) => `${n} said it in the corridor, and Raghav sir said that group work was also a subject. Everyone got the same B. Vikram has since told the wing that ${n} runs to the staff room, and the wing has half believed him.`,
            statDeltas: { mood: -8, social: -8 },
            people: { [RIVAL]: -10, [MENTOR]: -2 },
          },
          badChance: 0.4,
        },
        c: {
          narrative: (n) => `${n} gave Vikram until Sunday night and quietly wrote a thin version of his section in case. At eleven he sent four pages, two of them usable. ${n} stitched the lot together by one and went to bed annoyed, but in bed.`,
          statDeltas: { energy: -8, mood: 2 },
          people: { [RIVAL]: 2 },
        },
      },
    },
    {
      prompt: (n) => `Diwali falls nine days before the end-semester papers. Maa has already made the chakli and is asking about trains. The hostel will be empty and silent, which is either the best place in the country to study or the loneliest.`,
      presenter: PARENT,
      line: () => "Diwali without you is just lights. The train is at nine. Shall I book?",
      expiresAfterMin: 480,
      options: [
        { id: "a", label: "Take the night train home", risk: "low", hint: "Four days of being fed, and very little revision" },
        { id: "b", label: "Stay back in the empty hostel", risk: "low", hint: "The whole syllabus, and nobody to say good night to" },
        { id: "c", label: "Go home for one day only", risk: "medium", hint: "Two nights on a train for one evening of lamps" },
      ],
      defaultOptionId: "a",
      outcomes: {
        a: {
          narrative: (n) => `${n} went home with three textbooks and opened one of them, once. Maa lit the lamps at dusk and asked nothing about marks for four whole days. ${n} came back two kilos heavier with a steel dabba of chakli that the wing finished in an hour.`,
          statDeltas: { money: -900, mood: 16, social: 8, health: 4 },
          people: { [PARENT]: 10 },
        },
        b: {
          narrative: (n) => `${n} stayed. The corridor lights were on a timer and the mess served one dish. On Diwali night the watchman shared a box of sweets and they watched the city's fireworks from the terrace, and ${n} rang Maa and said it was nice, which was nearly true.`,
          statDeltas: { mood: -8, social: -8, energy: 4 },
          people: { [PARENT]: -6, [MENTOR]: 3 },
        },
        c: {
          good: {
            narrative: (n) => `${n} reached home at noon, lit the lamps, ate twice, and was on the night train again with a parcel on each knee. Somewhere after midnight a whole unit of thermodynamics went in, by the light of the door end of the coach.`,
            statDeltas: { money: -1100, mood: 10, energy: -12 },
            people: { [PARENT]: 7 },
          },
          bad: {
            narrative: (n) => `The return train ran seven hours late and ${n} spent Diwali night on a platform bench with a textbook and a samosa. Maa was happy for the half day. The first lecture back was attended by ${n}'s body only.`,
            statDeltas: { money: -1100, mood: -4, energy: -20 },
            people: { [PARENT]: 5 },
            effect: { kind: "exhausted", days: 1 },
          },
          badChance: 0.4,
        },
      },
    },
    {
      prompt: (n) => `A small firm in the industrial estate has shortlisted ${n} for a summer internship, a real one with a stipend. The interview is tomorrow at eleven. So is the lab viva, which Raghav sir has never once been known to reschedule.`,
      presenter: "phone",
      line: () => "HR here. Your interview is at eleven tomorrow. We cannot move the slot.",
      expiresAfterMin: 360,
      options: [
        { id: "a", label: "Skip the viva for the interview", risk: "medium", hint: "A summer's stipend against ten internal marks" },
        { id: "b", label: "Ask Raghav sir to move your viva", risk: "low", hint: "He may say no, and he will remember" },
        { id: "c", label: "Turn the interview down", risk: "low", hint: "The marks are safe, the summer is open" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `${n} went in a borrowed shirt and talked for forty minutes about a mini-project nobody at college had asked about. They offered it on the spot. The viva was marked absent, and for once the sums came out in ${n}'s favour.`,
            statDeltas: { mood: 16, money: 2500 },
            people: { [MENTOR]: -6 },
            effect: { kind: "inspired", days: 1 },
          },
          bad: {
            narrative: (n) => `The interview lasted nine minutes and ended with 'we will let you know', which they did not. The viva was marked absent. ${n} came back on the two o'clock bus with the borrowed shirt still tucked in.`,
            statDeltas: { mood: -14, energy: -6 },
            people: { [MENTOR]: -8 },
          },
          badChance: 0.5,
        },
        b: {
          narrative: (n) => `${n} knocked at the staff room and asked. Raghav sir looked at the letter for a long moment, wrote '8.30, sharp' on its corner and went back to his tea. ${n} did the viva at half past eight and the interview at eleven, and ate nothing until four.`,
          statDeltas: { mood: 8, energy: -10, hunger: -8 },
          people: { [MENTOR]: 5 },
        },
        c: {
          narrative: (n) => `${n} rang back and declined, politely, twice, because the first time did not come out. The viva went well. Vikram, it turned out, had been shortlisted too, and had gone.`,
          statDeltas: { mood: -6, energy: 3 },
          people: { [MENTOR]: 3, [RIVAL]: -3 },
        },
      },
    },
  ],
};

// ---------------------------------------------------------------------------
// Teacher
// ---------------------------------------------------------------------------

const teacher: Career = {
  track: {
    employer: "Vidya Niketan High School",
    workplace: "school",
    workScene: "office_desk_work",
    jobs: { early: "Assistant teacher, Classes 8 and 9", mid: "Vice-principal", late: "Trustee and visiting teacher, three days a week" },
    sideGig: "home tuitions for a builder's twin sons",
    bigJob: "the Class 9 half-yearly results",
    firstWin: "A whole class clearing the unit test for the first time",
  },
  home: "A one-room-kitchen on the second floor, ten minutes from the school",
  backstory: (c) =>
    `${c.name} is ${c.age} and in a second year of teaching at Vidya Niketan High School in ${c.city}, with forty-three children in 9B, a box of chalk that never lasts the week, and a voice that is gone by Friday. ${c.background} ` +
    `The salary is modest and arrives late in the months when fees do. ${first(MENTOR)} Iyer, the head of department, has taught in the same room for thirty years; he reads every lesson plan twice and returns it with one pencil mark. ` +
    `${first(RIVAL)} Malhotra joined the same June, runs a tuition batch of sixty from his terrace, and is very popular with the parents who pay for it. ` +
    `${first(FRIEND)} Deshpande teaches PT, owns a scooty and a whistle, and is the only reason the staff room is bearable. Tea and samosas come from the canteen, where ${first(LOVE)} keeps a second cup aside at the eleven o'clock break without being asked. ` +
    `${PARENT} calls every Sunday at ten, proud of the job and unimpressed by the pay. Evenings are forty notebooks and, when they are done, ${lower(c.interest)}. ${c.name} became a teacher on purpose, and would like to still believe that by March.`,
  routines: (c) => ["Staff-room chai at the eleven o'clock break", "Forty notebooks before dinner", `${c.interest} once the marking is done`],
  goals: (c) => [c.ambitious ? "Be made class teacher of a board class within three years" : "Get every child in 9B through the year", "Be the teacher somebody remembers"],
  fears: ["Becoming the kind of teacher who has stopped noticing", "Never earning enough to send money home"],
  npcs: [
    { name: MENTOR, role: "colleague", affinity: 20, summary: "Head of department, thirty years in the same classroom. One pencil mark per lesson plan." },
    { name: FRIEND, role: "friend", affinity: 70, summary: "The PT teacher. A scooty, a whistle, and the only laugh in the staff room." },
    { name: LOVE, role: "other", affinity: 25, summary: "Runs the school canteen. Keeps a second cup of tea aside at the break." },
    { name: RIVAL, role: "rival", affinity: -15, summary: "Joined the same June. Runs a tuition batch of sixty and is adored by the parents who pay." },
    { name: PARENT, role: "family", affinity: 75, summary: "Calls every Sunday at ten. Proud of the job, unimpressed by the salary." },
  ],
  days: [
    // Full teaching day
    [
      [360, "sleep", "home", "home_bedroom_sleep", "", ["…the milkman's bell already…"]],
      [30, "hygiene", "home", "home_bathroom_hygiene", "", ["Ironed sari, or the kurta? Kurta."]],
      [30, "eat", "home", "home_kitchen_eat", "Tea and two rusks, standing up", ["Proper breakfast tomorrow. I say that daily."]],
      [45, "commute", "the school road", "commute_transit", "A shared auto with three parents in it", ["They are all pretending not to know me."]],
      [255, "work", "{employer}", "WORK", "9B, then 8A, then 9B again", ["Forty-three faces. Six are listening.", "Who taught them fractions? Nobody, clearly."]],
      [45, "eat", "the staff room", "cafe_social", "Staff-room chai and a shared tiffin", ["Tanvi has brought her mother's thepla.", "Kiran kept a second cup. Again."], [FRIEND, LOVE]],
      [195, "work", "{employer}", "WORK", "Afternoon periods and a substitution", ["A free period, taken away. Naturally.", "The back bench is planning something."]],
      [60, "work", "{employer}", "WORK", "Lesson plans back from Raghav sir", ["One pencil mark. On the title.", "Vikram's plan came back blank. Of course."], [MENTOR, RIVAL]],
      [45, "commute", "the school road", "commute_transit", "", ["My throat feels like sandpaper."]],
      [60, "eat", "home", "home_kitchen_eat", "Khichdi and curd", ["Food that asks nothing of me."]],
      [135, "work", "home", "home_living_leisure", "Forty notebooks and a red pen", ["Same mistake, forty times. So it's my mistake.", "This one drew a tiger in the margin. Good tiger."]],
      [90, "leisure", "home", "home_living_leisure", "The radio, and feet up at last", ["Nobody is calling me 'teacher' right now."]],
      [90, "sleep", "home", "home_bedroom_sleep", "", ["…did I set the test paper?…"]],
    ],
    // Parent-teacher meeting
    [
      [375, "sleep", "home", "home_bedroom_sleep", "", ["…five more minutes…"]],
      [30, "hygiene", "home", "home_bathroom_hygiene", "", ["Look calm. Parents can smell fear."]],
      [30, "eat", "home", "home_kitchen_eat", "Poha, eaten sitting down for once", ["A sat-down breakfast. A small miracle."]],
      [45, "commute", "the school road", "commute_transit", "", ["Reports in the bag. Don't forget the bag."]],
      [240, "work", "{employer}", "WORK", "Unit test, and the silence of an exam hall", ["Somebody in row three is breathing answers."]],
      [45, "eat", "the school canteen", "cafe_social", "Samosa and tea at Kiran's counter", ["Kiran asks how 9B is. Nobody else asks."], [LOVE]],
      [165, "work", "{employer}", "WORK", "Double period of revision", ["If I explain it a fourth way, will it land?"]],
      [90, "work", "{employer}", "WORK", "Parent-teacher meeting", ["Every parent wants two more marks.", "Raghav sir is watching how I handle this."], [MENTOR]],
      [45, "commute", "the school road", "commute_transit", "", ["I said 'he has potential' eleven times."]],
      [45, "shopping", "the market", "shop_groceries", "Vegetables, chalk and red refills", ["Buying my own chalk. What a profession."]],
      [60, "eat", "home", "home_kitchen_eat", "Roti and bhindi", ["I cooked. Let the record show it."]],
      [90, "leisure", "home", "home_living_leisure", "A call from Maa, early this week", ["Yes Maa, they pay me. Eventually."], [PARENT]],
      [75, "work", "home", "home_living_leisure", "Tomorrow's lesson plan", ["Start with a story. They remember stories."]],
      [105, "sleep", "home", "home_bedroom_sleep", "", ["…forty-three report cards…"]],
    ],
    // Saturday half-day
    [
      [420, "sleep", "home", "home_bedroom_sleep", "", ["…half day. Thank God…"]],
      [30, "hygiene", "home", "home_bathroom_hygiene", "", ["Saturday face."]],
      [30, "eat", "home", "home_kitchen_eat", "Idli from the cart downstairs", ["Four idlis, ten rupees, perfect."]],
      [45, "commute", "the school road", "commute_transit", "", ["Even the auto is in a good mood."]],
      [255, "work", "{employer}", "WORK", "Half-day: activity period and the house quiz", ["They know every answer when it isn't a test."], [FRIEND]],
      [60, "eat", "the dosa place", "restaurant_eat", "Masala dosa with Tanvi, her treat", ["She's telling the sports-day story again.", "I needed to laugh like that."], [FRIEND]],
      [45, "commute", "the school road", "commute_transit", "", ["A whole afternoon. What do people do?"]],
      [75, "chores", "home", "home_chores", "A week of washing and a swept floor", ["Chalk dust in every single pocket."]],
      [90, "exercise", "the park", "park_walk", "A long walk round the municipal garden", ["Two of my students just hid behind a tree."]],
      [60, "socialize", "the tea stall", "cafe_social", "Tea outside the school gate", ["Kiran is different away from the counter."], [LOVE]],
      [60, "eat", "home", "home_kitchen_eat", "Pulao, and enough for tomorrow", ["Sunday's lunch, solved."]],
      [120, "leisure", "home", "home_living_leisure", "An evening with nothing to correct", ["No red pen tonight. None."]],
      [150, "sleep", "home", "home_bedroom_sleep", "", ["…no bell tomorrow…"]],
    ],
  ],
  notable: [
    { title: () => "Raghav sir sat in on the lesson and stayed to the end", text: (n) => `He left without a word, and the next morning there was a new box of coloured chalk on ${n}'s desk.`, importance: 3, statDeltas: { mood: 9 } },
    { title: () => "Salaries are delayed again this month", text: (n) => `The office put up a notice about 'fee collection', and ${n} counted what was left in the steel dabba at home.`, importance: 2, statDeltas: { money: -1800, mood: -5 } },
    { title: () => "The back-bencher handed in his homework", text: (n) => `All of it, in pencil, with a tiger drawn at the end. ${n} gave the tiger a star.`, importance: 2, statDeltas: { mood: 8 } },
    { title: () => "A parent complained to the principal", text: (n) => `It was about four marks in a unit test. ${n} was called in, explained it calmly, and shook all the way back to the staff room.`, importance: 3, statDeltas: { mood: -9 } },
    { title: (t) => t.firstWin, text: (n) => `${n} read the list twice to be sure, and then a third time out loud to Tanvi in the corridor.`, importance: 3, statDeltas: { mood: 12 } },
  ],
  crossroads: [
    {
      prompt: (n) => `Mr Shetty, who is on the school's managing committee, has come about his daughter's maths paper. She has 31 and needs 33 to pass. He is very polite. He mentions the committee twice and the word 'confirmation' once.`,
      presenter: "letter",
      line: () => "A note from Mr Shetty: 'Two marks is nothing between reasonable people.'",
      expiresAfterMin: 420,
      options: [
        { id: "a", label: "Hold the marks as they are", risk: "medium", hint: "Honest, and noted by the committee" },
        { id: "b", label: "Offer her a fair re-test", risk: "low", hint: "More work for you, a real chance for her" },
        { id: "c", label: "Find the two marks", risk: "low", hint: "Everyone is happy, except you" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `${n} said the paper stood as marked. Mr Shetty left without his tea. Raghav sir heard about it by lunch, said nothing, and countersigned the mark sheet himself in ink.`,
            statDeltas: { mood: 8 },
            people: { [MENTOR]: 9 },
          },
          bad: {
            narrative: (n) => `${n} said the paper stood. The principal called at four to talk about 'flexibility' and 'the school's well-wishers', and ${n}'s confirmation letter, due this month, has not come.`,
            statDeltas: { mood: -10 },
            people: { [MENTOR]: 6 },
          },
          badChance: 0.45,
        },
        b: {
          narrative: (n) => `${n} offered a re-test on Saturday and three lunch breaks of help before it. The girl turned up to all three, sullen and then less so, and scored 41 on her own. Mr Shetty did not say thank you. She did.`,
          statDeltas: { mood: 9, energy: -8 },
          people: { [MENTOR]: 5 },
        },
        c: {
          narrative: (n) => `${n} found two marks in question seven that were not really there. Everyone was very pleasant about it. By Monday, three more parents had asked for an appointment.`,
          statDeltas: { mood: -9 },
          people: { [MENTOR]: -8, [RIVAL]: 3 },
        },
      },
    },
    {
      prompt: (n, t) => `Vikram's tuition batch has overflowed and he is passing on the extras: ${t.sideGig}, four evenings a week, for more than half a month's salary. The school's rules forbid teaching your own students privately. One of the twins is in 9B.`,
      presenter: RIVAL,
      line: () => "Four evenings, nine thousand. Everyone does it. Nobody checks.",
      expiresAfterMin: 420,
      options: [
        { id: "a", label: "Take the twins on quietly", risk: "medium", hint: "Real money, against the rules" },
        { id: "b", label: "Teach only the one not in your class", risk: "low", hint: "Half the fee, a clear conscience" },
        { id: "c", label: "Refuse the tuitions", risk: "low", hint: "Evenings and principles, both unpaid" },
      ],
      defaultOptionId: "c",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `${n} took both boys. The money came in a sealed envelope with a box of dry fruit, and for the first time there was something to send home. It is strange, now, marking that twin's paper in class.`,
            statDeltas: { money: 9000, energy: -12, mood: 3 },
            people: { [RIVAL]: 4, [PARENT]: 5 },
          },
          bad: {
            narrative: (n) => `It lasted three weeks. The twins' mother praised ${n} warmly at the school gate, in front of the vice-principal. There is a memo in ${n}'s file now, and Vikram has been heard saying he 'did warn everyone'.`,
            statDeltas: { money: 6000, mood: -12, energy: -10 },
            people: { [MENTOR]: -10, [RIVAL]: -6 },
          },
          badChance: 0.4,
        },
        b: {
          narrative: (n) => `${n} took the twin from 9A and told the mother plainly why not the other. She thought it over-scrupulous and paid half. Raghav sir, who hears everything, nodded once in the corridor.`,
          statDeltas: { money: 4500, energy: -7, mood: 4 },
          people: { [MENTOR]: 4 },
        },
        c: {
          narrative: (n) => `${n} said no. Vikram gave the twins to someone in the primary section and looked at ${n} with real puzzlement. The evenings stayed free, and the steel dabba stayed light.`,
          statDeltas: { mood: 2, energy: 4 },
          people: { [RIVAL]: -3 },
        },
      },
    },
    {
      prompt: (n) => `Arjun in 9B, the one who draws tigers, has stopped handing in anything and falls asleep by the third period. Tanvi says he works nights at his uncle's tea stall. He will fail the half-yearly as things stand, and the school does not keep repeaters.`,
      presenter: FRIEND,
      line: () => "That boy is at a tea stall till midnight. Someone should do something.",
      expiresAfterMin: 480,
      options: [
        { id: "a", label: "Teach him at seven every morning", risk: "low", hint: "An hour of your sleep for a term" },
        { id: "b", label: "Go and speak to the uncle", risk: "medium", hint: "Might help, might make it worse" },
        { id: "c", label: "Report it and let the office decide", risk: "low", hint: "By the book" },
      ],
      defaultOptionId: "a",
      outcomes: {
        a: {
          narrative: (n) => `Seven o'clock, an empty classroom, Arjun and a packet of glucose biscuits. He is slow and stubborn and, it turns out, quick at geometry. He passed the half-yearly by nine marks and left a tiger on ${n}'s desk, wearing spectacles.`,
          statDeltas: { mood: 14, energy: -12 },
          people: { [FRIEND]: 5, [MENTOR]: 5 },
          effect: { kind: "inspired", days: 1 },
        },
        b: {
          good: {
            narrative: (n) => `The uncle was not a villain, only short of hands. He listened, scratched his neck, and agreed to send the boy home by eight. Arjun now stays awake until at least the fifth period.`,
            statDeltas: { mood: 10, social: 5 },
            people: { [FRIEND]: 6 },
          },
          bad: {
            narrative: (n) => `The uncle took it as an insult and said so, loudly, in front of the stall. Arjun did not come to school for a week, and when he did he would not look up from his desk.`,
            statDeltas: { mood: -11 },
            people: { [FRIEND]: 2 },
          },
          badChance: 0.4,
        },
        c: {
          narrative: (n) => `${n} filled in the form. The office sent a printed letter to an address where nobody reads English. Arjun failed the half-yearly, and in April his name was not on the Class 10 list.`,
          statDeltas: { mood: -8 },
          people: { [FRIEND]: -6 },
        },
      },
    },
    {
      prompt: (n) => `The annual picnic is tomorrow and the hired bus has not come; the driver sent instead is a stranger who smells of last night and wants to make up time on the ghat road. Tanvi wants to cancel. Forty-three children are already in their seats with their tiffins.`,
      presenter: FRIEND,
      line: () => "I don't like that driver. But look at their faces. Your class, your call.",
      expiresAfterMin: 360,
      options: [
        { id: "a", label: "Board the bus and watch the driver", risk: "high", hint: "The picnic goes ahead, on a ghat road" },
        { id: "b", label: "Hold the picnic on the school ground", risk: "low", hint: "Tiffins under the neem tree, and some sulking" },
        { id: "c", label: "Postpone and demand another driver", risk: "low", hint: "Tears today, a proper trip next week" },
      ],
      defaultOptionId: "c",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `${n} sat directly behind the driver the whole way and said 'slowly' eleven times. He sobered up by the second toll. The children sang all the way to the dam and all the way back, and nobody but Tanvi knows how tightly ${n} held the seat rail.`,
            statDeltas: { mood: 12, social: 10, energy: -14 },
            people: { [FRIEND]: 4 },
          },
          bad: {
            narrative: (n) => `He took the fourth bend too fast and the bus went into the retaining wall. The children were shaken and bruised and, by a mercy, no worse. ${n} had been standing in the aisle counting heads, and went into the front rail with a shoulder and a forehead.`,
            statDeltas: { health: -27, mood: -14, energy: -14, money: -3000 },
            people: { [FRIEND]: 5, [MENTOR]: -6 },
            healthRisk: 0.08,
            effect: { kind: "bandaged", days: 2 },
          },
          badChance: 0.4,
          fatalChance: 0.08,
          fatalNarrative: (n) => `On the sixth bend the driver braked late and the bus tipped against the parapet. ${n} was in the aisle, between the door and the front rows, and took the worst of it. Every one of the forty-three children walked off that bus. Their teacher did not.`,
        },
        b: {
          narrative: (n) => `${n} announced a picnic on the school ground with the confidence of someone announcing a holiday. There were tiffins under the neem tree, a tug of war, and Tanvi's whistle. By three o'clock most of them had forgotten the dam.`,
          statDeltas: { mood: 7, social: 8, energy: -8 },
          people: { [FRIEND]: 8 },
        },
        c: {
          narrative: (n) => `${n} sent the bus away and faced forty-three betrayed faces. Raghav sir rang the transport company himself. The trip went the following Friday with the regular driver, and was, the children agreed, 'all right'.`,
          statDeltas: { mood: 3, social: -3 },
          people: { [FRIEND]: 6, [MENTOR]: 5 },
        },
      },
    },
    {
      prompt: (n) => `The Class 9 trip to the planetarium is six hundred rupees a head, and one name on ${n}'s list has a blank beside it. Meenal, who asks the best questions in 9B, has told the others she 'doesn't like buses'. Kiran at the canteen has noticed other things.`,
      presenter: LOVE,
      line: () => "Meenal has stopped buying even the two-rupee biscuit. The trip fee, I think.",
      expiresAfterMin: 420,
      options: [
        { id: "a", label: "Pay Meenal's trip fee yourself", risk: "low", hint: "Six hundred rupees, and she must never know" },
        { id: "b", label: "Raise it from the staff room quietly", risk: "low", hint: "Fifty rupees a head, and a few raised eyebrows" },
        { id: "c", label: "Ask the office to waive it", risk: "medium", hint: "Proper, and it goes on a list with her name on it" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          narrative: (n) => `${n} paid at the office window and had the receipt made out to 'school fund'. Meenal was told a seat had fallen free. She spent the whole star show with her mouth open and asked the guide a question he had to look up.`,
          statDeltas: { money: -600, mood: 12 },
          people: { [LOVE]: 6 },
        },
        b: {
          narrative: (n) => `${n} passed an envelope round the staff room with no name on it. Tanvi put in a hundred and glared at everyone else until they did the same. There was enough left over for Meenal's lunch, and for an ice cream nobody had planned.`,
          statDeltas: { mood: 10, social: 8 },
          people: { [FRIEND]: 5, [LOVE]: 5 },
        },
        c: {
          good: {
            narrative: (n) => `The office waived it without a murmur and, for once, without a form. Meenal went. Raghav sir said afterwards that there was a welfare fund for exactly this and that ${n} might have asked him sooner.`,
            statDeltas: { mood: 6 },
            people: { [MENTOR]: 4 },
          },
          bad: {
            narrative: (n) => `The office waived it, and put up the list of 'fee concession students' on the notice board as it always does. Meenal went on the trip and sat at the back of the bus. She has not put her hand up in class since.`,
            statDeltas: { mood: -12 },
            people: { [LOVE]: -4 },
          },
          badChance: 0.45,
        },
      },
    },
    {
      prompt: (n, t) => `The inspectors come on Monday. ${n}'s lesson records have three honest gaps from the week of the fever, and Raghav sir has been told by the principal that the ${t.workplace}'s registers will be complete. He has brought ${n} a pen of the right colour.`,
      presenter: MENTOR,
      line: () => "Inspection is Monday. The registers must look complete. You understand me.",
      expiresAfterMin: 480,
      options: [
        { id: "a", label: "Fill in the missing lesson records", risk: "medium", hint: "Three neat lies in blue ink" },
        { id: "b", label: "Hand in the registers with the gaps", risk: "medium", hint: "True, and visible from across the room" },
        { id: "c", label: "Stay late and teach the missed lessons", risk: "low", hint: "Three extra periods before Monday" },
      ],
      defaultOptionId: "c",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `${n} filled the three boxes on Friday evening. The inspector turned the page without reading it and asked about the water cooler. Nothing happened, and ${n} has thought about that nothing rather more than expected.`,
            statDeltas: { mood: -6 },
            people: { [MENTOR]: 4 },
          },
          bad: {
            narrative: (n) => `The inspector asked 9B what they had learnt on the fourteenth. Forty-three children said, in one voice, that Teacher had been absent. Raghav sir took the blame in the principal's office and has been very formal with ${n} ever since.`,
            statDeltas: { mood: -14, social: -4 },
            people: { [MENTOR]: -10 },
          },
          badChance: 0.35,
        },
        b: {
          narrative: (n) => `${n} left the gaps and wrote 'on medical leave' beside them with the dates. The inspector circled it, nodded, and wrote nothing down. The principal was displeased for a week. Raghav sir said only, 'Well. That is one way.'`,
          statDeltas: { mood: 5 },
          people: { [MENTOR]: 2 },
        },
        c: {
          narrative: (n) => `${n} kept 9B back for three zero periods and taught the missed lessons to forty-three yawning faces, with glucose biscuits as a bribe. The records were filled in truthfully on Saturday. ${n}'s voice was gone by Sunday.`,
          statDeltas: { energy: -14, mood: 6, money: -200 },
          people: { [MENTOR]: 6 },
          effect: { kind: "exhausted", days: 1 },
        },
      },
    },
    {
      prompt: (n) => `Annual Day is five weeks off and the play has no director, the last one having gone on maternity leave with the script. Tanvi has volunteered ${n} in the staff meeting, in ${n}'s absence, with great warmth.`,
      presenter: FRIEND,
      line: () => "Annual Day play needs a director. I said you'd love it. You'll love it.",
      expiresAfterMin: 420,
      options: [
        { id: "a", label: "Direct the Annual Day play", risk: "medium", hint: "Sixty children, one stage, five weeks of evenings" },
        { id: "b", label: "Help Tanvi with the costumes only", risk: "low", hint: "Safety pins and gold paper, and home by six" },
        { id: "c", label: "Say no to Annual Day", risk: "low", hint: "The marking gets done. The corridor goes quiet when you pass" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `The king forgot his lines and the tree fell over, and it was the best play the school has put on in ten years. Arjun, who never speaks, played the drum. Parents stood. ${n} watched from the wings with a prompt copy and wet eyes.`,
            statDeltas: { mood: 18, energy: -16, social: 12 },
            people: { [FRIEND]: 10, [MENTOR]: 5 },
            effect: { kind: "inspired", days: 2 },
          },
          bad: {
            narrative: (n) => `The sound system failed in the second scene and the chief guest left before the third. ${n} had not marked a notebook in five weeks and spent the following fortnight catching up at the kitchen table until midnight.`,
            statDeltas: { mood: -8, energy: -20, social: 6 },
            people: { [FRIEND]: 6 },
            effect: { kind: "exhausted", days: 2 },
          },
          badChance: 0.35,
        },
        b: {
          narrative: (n) => `${n} made eleven crowns out of gold paper and one very convincing elephant's trunk. Tanvi directed, loudly, with a whistle. On the night ${n} stood at the side with a box of safety pins and was needed nine times.`,
          statDeltas: { mood: 8, energy: -6, social: 8 },
          people: { [FRIEND]: 6 },
        },
        c: {
          narrative: (n) => `${n} said no, clearly, and was not asked twice. The unit tests were marked on time for the first time all year. On Annual Day ${n} sat in the fourth row and clapped, and went home while the others were still pulling down the curtains.`,
          statDeltas: { mood: -4, energy: 6, social: -8 },
          people: { [FRIEND]: -6 },
        },
      },
    },
  ],
};

// ---------------------------------------------------------------------------
// Doctor
// ---------------------------------------------------------------------------

const doctor: Career = {
  track: {
    employer: "Sanjeevani General Hospital",
    workplace: "hospital",
    workScene: "office_desk_work",
    jobs: { early: "Junior resident, general medicine", mid: "Consultant physician", late: "Senior consultant, three OPD days a week" },
    sideGig: "night duty at a private nursing home",
    bigJob: "the monthly mortality review",
    firstWin: "First diagnosis the consultant had missed",
  },
  home: "A room in the residents' quarters behind the hospital laundry",
  backstory: (c) =>
    `${c.name} is ${c.age} and eight months into a junior residency in general medicine at Sanjeevani General Hospital in ${c.city}, a place with nine hundred beds, eleven hundred patients, and a lift that is reserved for the dead and the trustees. ${c.background} ` +
    `The quarters are behind the laundry and smell permanently of steam and Dettol. Dr ${first(MENTOR)} Iyer, the senior consultant, takes rounds at eight sharp, examines every patient twice, and has not praised a resident since 1998. ` +
    `${first(RIVAL)} Malhotra, the co-resident, is charming at the bedside and always standing nearest the consultant when a case goes well. ` +
    `${first(FRIEND)} Deshpande, from the same college batch, is in casualty across the corridor and has a scooty, strong opinions and a spare stethoscope. Dinner is usually at the night canteen, where ${first(LOVE)} keeps the counter open past one and remembers who has not eaten since breakfast. ` +
    `${PARENT} calls every Sunday at ten, and has learned to ask 'are you on duty?' before anything else. ${c.interest} belongs to another life, the one before the stipend and the thirty-six-hour calls. ${c.name} wanted to be a doctor since Class 6, and is trying to remember that at four in the morning.`,
  routines: (c) => ["Rounds at eight sharp with Dr Iyer", "Egg bhurji at the night canteen", `${c.interest}, on the one free Sunday a month`],
  goals: (c) => [c.ambitious ? "Get a DM seat in cardiology" : "Become the doctor patients ask for by name", "Sleep seven hours in a row, once"],
  fears: ["The one mistake that cannot be taken back", "Becoming someone who no longer learns the patients' names"],
  npcs: [
    { name: MENTOR, role: "colleague", affinity: 20, summary: "Senior consultant. Rounds at eight sharp, examines every patient twice, praises nobody." },
    { name: FRIEND, role: "friend", affinity: 70, summary: "Batchmate, now in casualty. A scooty, strong opinions and a spare stethoscope." },
    { name: LOVE, role: "other", affinity: 25, summary: "Runs the night canteen. Keeps the counter open past one for the residents." },
    { name: RIVAL, role: "rival", affinity: -15, summary: "Co-resident. Wonderful at the bedside, and nearest the consultant when a case goes well." },
    { name: PARENT, role: "family", affinity: 75, summary: "Calls every Sunday at ten. Asks 'are you on duty?' before anything else." },
  ],
  days: [
    // OPD day
    [
      [345, "sleep", "the residents' quarters", "home_bedroom_sleep", "", ["…the laundry boiler has started…"]],
      [30, "hygiene", "the residents' quarters", "home_bathroom_hygiene", "", ["Clean coat. Second-cleanest, anyway."]],
      [30, "eat", "the residents' quarters", "home_kitchen_eat", "Bread-omelette from the cart at the gate", ["Eat now. There may not be a lunch."]],
      [45, "commute", "the hospital campus", "commute_transit", "Across the campus, past the OPD queue", ["The line is already round the building."]],
      [120, "work", "{employer}", "WORK", "Ward rounds with Dr Iyer", ["He's going to ask me bed fourteen's potassium.", "Vikram answered before I could open my mouth."], [MENTOR, RIVAL]],
      [240, "work", "{employer}", "WORK", "OPD, forty patients before lunch", ["Four minutes each. It isn't enough.", "She travelled six hours for this. Listen properly."]],
      [30, "eat", "the canteen", "cafe_social", "Chai and a vada pav, standing", ["Kiran handed it over before I'd asked."], [LOVE]],
      [240, "work", "{employer}", "WORK", "Casualty cover with Tanvi", ["Chest pain in bed two. Move.", "Tanvi makes this look easy. It isn't."], [FRIEND]],
      [45, "commute", "the hospital campus", "commute_transit", "", ["My feet have their own pulse."]],
      [60, "eat", "the night canteen", "home_kitchen_eat", "Dal-rice at last", ["First time I've sat down since six."]],
      [75, "leisure", "the residents' quarters", "home_living_leisure", "Lying flat, phone on the chest", ["Don't ring. Please don't ring."]],
      [60, "study", "the residents' quarters", "home_living_leisure", "Two pages of Harrison's before sleep", ["I read that paragraph. I think."]],
      [120, "sleep", "the residents' quarters", "home_bedroom_sleep", "", ["…bed fourteen's potassium…"]],
    ],
    // Procedure day
    [
      [390, "sleep", "the residents' quarters", "home_bedroom_sleep", "", ["…five more minutes…"]],
      [30, "hygiene", "the residents' quarters", "home_bathroom_hygiene", "", ["Awake. Technically."]],
      [30, "eat", "the residents' quarters", "home_kitchen_eat", "Idli from the gate, eaten walking", ["Breakfast at a brisk trot."]],
      [45, "commute", "the hospital campus", "commute_transit", "", ["Two ambulances in already. Busy day."]],
      [105, "work", "{employer}", "WORK", "Rounds: twenty-two beds, eleven discharges", ["If I discharge four, I can admit four."], [MENTOR]],
      [180, "work", "{employer}", "WORK", "Procedure room: three taps and a central line", ["Steady hands. Breathe out.", "Got it first go. Nobody saw."]],
      [45, "eat", "the canteen", "restaurant_eat", "A real lunch, a proper thali", ["Kiran says I look like a ghost. Fair."], [LOVE]],
      [195, "work", "{employer}", "WORK", "Afternoon OPD and a pile of discharge summaries", ["The paperwork takes longer than the medicine."], [RIVAL]],
      [60, "socialize", "the canteen", "cafe_social", "Chai on the casualty steps with Tanvi", ["She's had a worse day. She's still laughing."], [FRIEND]],
      [45, "commute", "the hospital campus", "commute_transit", "", ["Out before dark. Unheard of."]],
      [45, "exercise", "the campus ground", "park_walk", "Four slow rounds of the hospital ground", ["I tell patients to do this. Hypocrite."]],
      [60, "eat", "the night canteen", "home_kitchen_eat", "Egg bhurji and pav", ["The best thing on any menu in this city."]],
      [90, "leisure", "the residents' quarters", "home_living_leisure", "A call from Maa", ["Yes Maa, I'm eating. No, not on duty."], [PARENT]],
      [120, "sleep", "the residents' quarters", "home_bedroom_sleep", "", ["…did I sign bed nine's chart?…"]],
    ],
    // Evening shift
    [
      [480, "sleep", "the residents' quarters", "home_bedroom_sleep", "", ["…evening shift. Sleep while you can…"]],
      [30, "hygiene", "the residents' quarters", "home_bathroom_hygiene", "", ["A shower with time in it."]],
      [45, "eat", "the residents' quarters", "home_kitchen_eat", "Poha and two cups of tea", ["A morning. I'd forgotten those."]],
      [75, "chores", "the residents' quarters", "home_chores", "Three coats and a week of scrubs", ["Is that iodine or dal? Don't ask."]],
      [60, "shopping", "the market", "shop_groceries", "Soap, biscuits and a new pen torch", ["Someone borrowed the last one for ever."]],
      [60, "eat", "the canteen", "restaurant_eat", "Lunch before the storm", ["Eat heavy. It's a long one."], [LOVE]],
      [45, "commute", "the hospital campus", "commute_transit", "", ["Casualty looks full from here."]],
      [285, "work", "{employer}", "WORK", "Evening casualty: fevers, falls and a road accident", ["Sickest first. Not loudest first.", "Where is the on-call? Where is anyone?"], [FRIEND]],
      [30, "eat", "the night canteen", "cafe_social", "Night-canteen chai, eleven minutes of it", ["Kiran kept the stove on for us."], [LOVE]],
      [195, "work", "{employer}", "WORK", "Ward calls until the handover", ["Bed six is breathing easier. Good.", "Write it down before you forget."]],
      [45, "commute", "the hospital campus", "commute_transit", "", ["The laundry steam looks like fog."]],
      [90, "sleep", "the residents' quarters", "home_bedroom_sleep", "", ["…don't ring…"]],
    ],
  ],
  notable: [
    { title: () => "Dr Iyer said 'good catch' on rounds", text: (n) => `Two words, to the chart and not to ${n}, and it has been replaying ever since.`, importance: 3, statDeltas: { mood: 10 } },
    { title: () => "The stipend is late again", text: (n) => `The accounts office said 'next week' with great confidence, and ${n} put the canteen dinners on the tab.`, importance: 2, statDeltas: { money: -2000, mood: -4 } },
    { title: () => "A patient's daughter brought a steel dabba of laddoos", text: (n) => `She had asked the nurses for ${n} by name. ${n} shared them at the station and kept the note.`, importance: 2, statDeltas: { mood: 9, social: 4 } },
    { title: () => "Lost the patient in bed nine", text: (n) => `Everything was done properly and it was not enough. ${n} told the family in the corridor and then stood in the stairwell for a while.`, importance: 3, statDeltas: { mood: -12, energy: -5 } },
    { title: (t) => t.firstWin, text: (n) => `${n} had gone back to check at two in the morning, on a feeling, and the feeling was right.`, importance: 3, statDeltas: { mood: 12 } },
  ],
  crossroads: [
    {
      prompt: (n) => `Ten at night in casualty and one ventilator free. A labourer of thirty with a head injury has just come in from the highway; a retired judge of seventy-eight with pneumonia has been waiting an hour, and his son has the medical superintendent on the phone. Tanvi is looking at ${n}.`,
      presenter: FRIEND,
      line: () => "One ventilator, two patients. I'll back whatever you decide. Decide.",
      expiresAfterMin: 360,
      options: [
        { id: "a", label: "Ventilate the head injury first", risk: "medium", hint: "By the triage book, against the phone call" },
        { id: "b", label: "Give it to the judge", risk: "low", hint: "The superintendent will be pleased" },
        { id: "c", label: "Bag one by hand and find a second machine", risk: "medium", hint: "Refuse to choose, and run" },
      ],
      defaultOptionId: "a",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `${n} tubed the labourer and put the judge on high-flow oxygen with a nurse at his side. Both were alive at handover. The superintendent's call came anyway, and Dr Iyer took it, and said only: 'My resident followed the protocol.'`,
            statDeltas: { mood: 12, energy: -12 },
            people: { [MENTOR]: 10, [FRIEND]: 6 },
          },
          bad: {
            narrative: (n) => `${n} tubed the labourer, who lived. The judge worsened at three and was moved to a private hospital by a furious family. There is a letter of complaint with ${n}'s name in it, and Dr Iyer has asked to see the notes.`,
            statDeltas: { mood: -12, energy: -14 },
            people: { [MENTOR]: 4, [FRIEND]: 6 },
          },
          badChance: 0.4,
        },
        b: {
          narrative: (n) => `The judge got the ventilator and the superintendent sent his thanks. Tanvi bagged the labourer by hand for two hours until a machine came free. He lived, just. She has not quite met ${n}'s eye since.`,
          statDeltas: { mood: -10, energy: -8 },
          people: { [FRIEND]: -9, [MENTOR]: -5 },
        },
        c: {
          narrative: (n) => `${n} put an intern on the bag and ran three floors to beg the surgical ICU for a transport ventilator, in slippers, at a sprint. It took nineteen minutes. Both men were ventilated by eleven, and ${n} was sick in the sluice room afterwards.`,
          statDeltas: { mood: 8, energy: -18 },
          people: { [FRIEND]: 8 },
          effect: { kind: "exhausted", days: 1 },
        },
      },
    },
    {
      prompt: (n) => `${n} has been on duty for thirty-four hours. The relief resident has not come, Vikram has asked for 'one small favour' covering his night as well, and the room in the quarters is six kilometres away because the campus one is being fumigated. Tanvi's scooty key is on the desk. The eyes keep closing on their own.`,
      presenter: RIVAL,
      line: () => "Cover my night too? Family thing. I'd do the same for you, you know that.",
      expiresAfterMin: 360,
      options: [
        { id: "a", label: "Refuse, and ride the scooty home", risk: "high", hint: "Your own bed, after thirty-four hours awake" },
        { id: "b", label: "Refuse, and sleep in the duty room", risk: "low", hint: "A bad bed thirty metres away" },
        { id: "c", label: "Cover Vikram's night as well", risk: "medium", hint: "A second night awake, and a favour owed" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `${n} rode home at twenty kilometres an hour with the visor up and the cold air doing the work of coffee, and slept for eleven hours without turning over. The phone had nine missed calls. None of them mattered.`,
            statDeltas: { energy: 18, mood: 8 },
            people: { [RIVAL]: -5 },
          },
          bad: {
            narrative: (n) => `${n} fell asleep at a red light, which was the lucky part, and woke up on the road with the scooty on one leg. Tanvi met the auto at the casualty door, stitched the chin herself, and did not ask about the scooty until the next day.`,
            statDeltas: { health: -26, mood: -10, energy: -12, money: -4000 },
            people: { [FRIEND]: 3, [RIVAL]: -5 },
            healthRisk: 0.08,
            effect: { kind: "bandaged", days: 2 },
          },
          badChance: 0.45,
          fatalChance: 0.08,
          fatalNarrative: (n) => `${n}'s eyes closed for three seconds on the flyover, thirty-four hours awake, and the scooty drifted across the line into the path of a bus. They brought ${n} back to the same casualty, to the same colleagues, and there was nothing left for any of them to do.`,
        },
        b: {
          narrative: (n) => `${n} said no to Vikram, handed over to the registrar, and slept in the duty room on a mattress that has seen things. Six hours, a crick in the neck, and a clear head at rounds.`,
          statDeltas: { energy: 10, mood: 2 },
          people: { [RIVAL]: -5 },
        },
        c: {
          good: {
            narrative: (n) => `${n} did the second night on tea and willpower, and nothing went wrong, which is the most anyone can say for a fifty-hour stretch. Vikram brought a box of mithai and now owes a favour he will never be allowed to forget.`,
            statDeltas: { energy: -22, mood: -2 },
            people: { [RIVAL]: 9 },
            effect: { kind: "exhausted", days: 2 },
          },
          bad: {
            narrative: (n) => `At four in the morning, hour forty-six, ${n} wrote a drug dose with the decimal point in the wrong place. The staff nurse caught it and said nothing to anyone. ${n} has not stopped thinking about the nurse who might not have.`,
            statDeltas: { energy: -24, mood: -14 },
            people: { [RIVAL]: 6 },
            effect: { kind: "exhausted", days: 2 },
          },
          badChance: 0.4,
        },
      },
    },
    {
      prompt: (n) => `Dr Iyer has written 'discharge today' on bed fourteen, an old farmer whose fever has settled. ${n} examined him at dawn and does not like the sound of the left lung. The X-ray machine is booked until evening, the ward needs the bed, and Dr Iyer does not enjoy being questioned by residents.`,
      presenter: MENTOR,
      line: () => "Bed fourteen goes home today. We need the bed. Is that understood?",
      expiresAfterMin: 420,
      options: [
        { id: "a", label: "Tell Dr Iyer you disagree", risk: "medium", hint: "On rounds, in front of everyone" },
        { id: "b", label: "Quietly keep him for one more X-ray", risk: "medium", hint: "Delay the paperwork and hope nobody asks" },
        { id: "c", label: "Discharge him as instructed", risk: "low", hint: "The consultant has thirty years on you" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `${n} said it on rounds with a dry mouth. Dr Iyer put his own stethoscope on the left lung for a long time, cancelled the discharge without comment, and at the door said: 'You examined him. I only read the chart.'`,
            statDeltas: { mood: 14 },
            people: { [MENTOR]: 12, [RIVAL]: -4 },
            effect: { kind: "inspired", days: 1 },
          },
          bad: {
            narrative: (n) => `${n} said it on rounds. Dr Iyer listened to the chest, found nothing, and spent four minutes on the subject of residents and bed occupancy while Vikram studied the floor. The X-ray that evening was clear.`,
            statDeltas: { mood: -11 },
            people: { [MENTOR]: -6, [RIVAL]: 3 },
          },
          badChance: 0.4,
        },
        b: {
          narrative: (n) => `${n} 'lost' the discharge summary until six and wheeled the old man to X-ray personally. There was a small effusion on the left. Dr Iyer saw the film next morning, looked at ${n} over his spectacles, and changed the antibiotics.`,
          statDeltas: { mood: 8, energy: -6 },
          people: { [MENTOR]: 5 },
        },
        c: {
          good: {
            narrative: (n) => `${n} discharged him. He went home on the afternoon bus with his grandson, and did not come back, which in this trade is the best news there is.`,
            statDeltas: { mood: -2 },
          },
          bad: {
            narrative: (n) => `${n} discharged him. He was back in casualty four days later, breathless, with the left lung half full. He will recover. ${n} wrote the readmission note without being asked and signed it very clearly.`,
            statDeltas: { mood: -14 },
            people: { [MENTOR]: -3 },
          },
          badChance: 0.45,
        },
      },
    },
    {
      prompt: (n, t) => `A private nursing home two streets away needs someone for ${t.sideGig}, three nights a week, at nearly double the stipend. It is against the residency bond, everybody does it, and Maa mentioned on Sunday that the loan instalment for ${n}'s college fees is due.`,
      presenter: "phone",
      line: () => "Doctor, three nights a week only. Cash. Nobody at Sanjeevani need know.",
      expiresAfterMin: 480,
      options: [
        { id: "a", label: "Take the nursing-home nights", risk: "medium", hint: "The loan paid, and no sleep at all" },
        { id: "b", label: "Do one night a week", risk: "low", hint: "A little money, a little sleep" },
        { id: "c", label: "Decline, and tell Maa the truth", risk: "low", hint: "The instalment will be late" },
      ],
      defaultOptionId: "c",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `Three nights a week of sleeping in a chair between deliveries and drips. The loan instalment went on time and Maa cried a little on the phone. ${n} has started falling asleep mid-sentence at the nurses' station.`,
            statDeltas: { money: 15000, energy: -20, mood: 2 },
            people: { [PARENT]: 8 },
            effect: { kind: "exhausted", days: 2 },
          },
          bad: {
            narrative: (n) => `It lasted a fortnight. ${n} dozed off on Dr Iyer's rounds, standing up, with a chart in hand. He asked one question, got an honest answer, and said the bond office would be told if it happened twice.`,
            statDeltas: { money: 7000, energy: -22, mood: -10 },
            people: { [MENTOR]: -9, [PARENT]: 4 },
            effect: { kind: "exhausted", days: 2 },
          },
          badChance: 0.45,
        },
        b: {
          narrative: (n) => `${n} took Saturdays only. It covers a third of the instalment and costs the one evening that used to be free. Tanvi says ${n} now has the social life of a ceiling fan.`,
          statDeltas: { money: 5000, energy: -9, social: -5 },
          people: { [PARENT]: 4 },
        },
        c: {
          narrative: (n) => `${n} said no to the nursing home and told Maa plainly what a stipend is. She was quiet, then said the bank manager was 'a reasonable man' and that ${n} should sleep. The instalment went ten days late, with a fine.`,
          statDeltas: { money: -1200, mood: 3, energy: 4 },
          people: { [PARENT]: 3 },
        },
      },
    },
    {
      prompt: (n) => `Bed nine is a farmer with a chest infection, three days into a seven-day course. His sons have a harvest standing and a tempo waiting outside, and want him home tonight. He is better. He is not well. It is eleven, and ${n} is the only doctor on the floor.`,
      presenter: "self",
      line: () => "If I let him go tonight, who answers when he comes back worse?",
      expiresAfterMin: 360,
      options: [
        { id: "a", label: "Sit with the family for an hour", risk: "low", hint: "Explain it all again, slowly, in their words" },
        { id: "b", label: "Have them sign and let him go", risk: "low", hint: "Against advice, on paper, with tablets" },
        { id: "c", label: "Call Dr Iyer down at midnight", risk: "medium", hint: "A consultant's word, and a consultant woken" },
      ],
      defaultOptionId: "a",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `${n} drew a pair of lungs on the back of a case sheet and shaded in the bad part. The elder son looked at it for a long time. They sent the tempo home with the younger one and stayed, and on the fifth day the old man walked to the gate himself.`,
            statDeltas: { mood: 12, energy: -8 },
            people: { [MENTOR]: 4 },
          },
          bad: {
            narrative: (n) => `${n} explained for an hour and they listened with great courtesy and took him at dawn anyway. The ward sister said it was the harvest talking, not the sons. ${n} wrote the note carefully and kept looking at bed nine for the rest of the shift.`,
            statDeltas: { mood: -8, energy: -10 },
          },
          badChance: 0.4,
        },
        b: {
          narrative: (n) => `${n} had the form signed with a thumbprint and counted out seven days of tablets into the old man's own hand, twice. He came to the OPD a fortnight later with a bag of groundnuts and no fever. It does not always end that way, and ${n} knows it.`,
          statDeltas: { mood: -3, energy: 2 },
        },
        c: {
          narrative: (n) => `Dr Iyer came down in a cardigan and said four sentences in Kannada. The family stayed. On the stairs he told ${n}, not unkindly, that the telephone was for dying men and that next time ${n} would find the four sentences without him.`,
          statDeltas: { mood: -4 },
          people: { [MENTOR]: -4 },
        },
      },
    },
    {
      prompt: (n) => `A boy from ${n}'s old school has got ${n}'s number from somebody's cousin. He has missed a fortnight at a new job and needs a certificate saying it was typhoid. It was not typhoid. He is very friendly about it and mentions his mother twice.`,
      presenter: "phone",
      line: () => "Just two lines on a letterhead, doctor sahib. Who will it hurt?",
      expiresAfterMin: 420,
      options: [
        { id: "a", label: "Write the certificate", risk: "medium", hint: "Two lines, a signature, a registration number" },
        { id: "b", label: "Offer to examine him properly first", risk: "low", hint: "He can have whatever is true" },
        { id: "c", label: "Refuse the certificate outright", risk: "low", hint: "Short call, long memory" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `${n} wrote it on a prescription pad and felt slightly sick doing so. He kept the job. A box of soan papdi arrived at the residents' quarters and ${n} left it in the duty room for the nurses, unopened.`,
            statDeltas: { mood: -8, social: 3 },
          },
          bad: {
            narrative: (n) => `His employer rang the hospital to check. The medical superintendent's office rang ${n}. It ended with a written apology and a warning in the file, and with ${n} blocking a number that had never been saved in the first place.`,
            statDeltas: { mood: -16, energy: -6 },
            people: { [MENTOR]: -10 },
          },
          badChance: 0.4,
        },
        b: {
          narrative: (n) => `${n} told him to come to the OPD on Thursday with his reports. He did not come on Thursday. He did tell three old classmates that ${n} had 'become a big person', which ${n} decided to take as a compliment.`,
          statDeltas: { mood: 4, social: -3 },
        },
        c: {
          narrative: (n) => `${n} said no in one sentence and wished his mother well. He hung up before the second half. It took four minutes, and ${n} went back to the ward lighter than expected.`,
          statDeltas: { mood: 6, social: -4 },
          people: { [MENTOR]: 2 },
        },
      },
    },
    {
      prompt: (n) => `A drug company is flying forty doctors to Goa for a 'continuing education weekend'. Vikram has two invitations and one of them has ${n}'s name pencilled on it. The only obligation is a dinner talk about an antibiotic the ward already uses too much of.`,
      presenter: RIVAL,
      line: () => "Goa, three nights, all paid. You only have to sit through one dinner talk.",
      expiresAfterMin: 480,
      options: [
        { id: "a", label: "Go to the Goa conference", risk: "medium", hint: "A beach, a buffet, and a rep who will call afterwards" },
        { id: "b", label: "Go, and pay your own way", risk: "low", hint: "The sea, and nine thousand rupees for a clear head" },
        { id: "c", label: "Stay and take the extra duties", risk: "low", hint: "Two more nights on the ward while half the unit swims" },
      ],
      defaultOptionId: "c",
      outcomes: {
        a: {
          narrative: (n) => `${n} slept nine hours a night for three nights and saw the sea for the first time in four years. The talk was forty slides. Since then a rep called Sunil has turned up outside the OPD every Tuesday with a pen and a smile, and knows ${n}'s name.`,
          statDeltas: { mood: 12, energy: 16, health: 4 },
          people: { [RIVAL]: 6, [MENTOR]: -5 },
        },
        b: {
          narrative: (n) => `${n} booked a sleeper bus and a room with a ceiling fan two lanes from the beach, and skipped the dinner talk for fish curry at a shack. Vikram thought it was the stupidest thing he had ever heard. ${n} came back brown, broke and owing nobody.`,
          statDeltas: { money: -9000, mood: 14, energy: 12 },
          people: { [RIVAL]: 2 },
        },
        c: {
          narrative: (n) => `${n} stayed and covered two extra nights on a ward with half its doctors missing. A boy with dengue turned the corner on the second. Dr Iyer, who had also not gone, shared his flask of coffee at four in the morning and did not say why.`,
          statDeltas: { energy: -16, mood: 4, money: 1500 },
          people: { [MENTOR]: 7 },
          effect: { kind: "exhausted", days: 1 },
        },
      },
    },
  ],
};

// ---------------------------------------------------------------------------
// Scientist
// ---------------------------------------------------------------------------

const scientist: Career = {
  track: {
    employer: "Vigyan Institute of Life Sciences",
    workplace: "lab",
    workScene: "office_desk_work",
    jobs: { early: "Junior research fellow", mid: "Principal investigator", late: "Emeritus professor, three days a week" },
    sideGig: "proof-reading theses for the students of a private college",
    bigJob: "the fellowship renewal review",
    firstWin: "First clean result, three repeats in a row",
  },
  home: "A room in the scholars' hostel, with a balcony facing the animal house",
  backstory: (c) =>
    `${c.name} is ${c.age} and a junior research fellow at the Vigyan Institute of Life Sciences in ${c.city}, eighteen months into a project on drought tolerance in ragi that was supposed to take twelve. ${c.background} ` +
    `The fellowship arrives three months late and all at once. The lab belongs to Dr ${first(MENTOR)} Iyer, who reads every lab notebook twice, believes nothing until the third repeat, and has not taken a holiday since the institute got its first centrifuge. ` +
    `${first(RIVAL)} Malhotra, the senior fellow at the next bench, has two papers and a talent for being first author on things. ` +
    `${first(FRIEND)} Deshpande works on the floor above, on fruit flies, and comes down with a scooty key and a plan whenever an experiment fails, which is often. The canteen behind the library is run by ${first(LOVE)}, who knows that a fellow ordering tea at nine at night has had a bad gel. ` +
    `${PARENT} calls every Sunday at ten and still tells the neighbours that ${c.name} is 'doing a doctor course'. ${c.interest} gets whatever the incubation times leave. Some days ${c.name} is certain this is the only work worth doing. On the others, the plants simply will not do what the hypothesis says.`,
  routines: (c) => ["First coffee beside the autoclave while it warms up", "Writing up the lab notebook before leaving, always", `${c.interest} during the long incubations`],
  goals: (c) => [c.ambitious ? "A first-author paper before the fellowship review" : "One result that holds up three times in a row", "Find out whether they are actually a scientist"],
  fears: ["Eighteen months of work adding up to nothing", "Being scooped by a lab with better equipment"],
  npcs: [
    { name: MENTOR, role: "colleague", affinity: 20, summary: "Head of the lab. Reads every notebook twice and believes nothing before the third repeat." },
    { name: FRIEND, role: "friend", affinity: 70, summary: "Works on fruit flies upstairs. Arrives with a scooty key whenever an experiment fails." },
    { name: LOVE, role: "other", affinity: 25, summary: "Runs the canteen behind the library. Can tell a bad gel from the way tea is ordered." },
    { name: RIVAL, role: "rival", affinity: -15, summary: "Senior fellow at the next bench. Two papers, and a gift for being first author." },
    { name: PARENT, role: "family", affinity: 75, summary: "Calls every Sunday at ten. Tells the neighbours it is 'a doctor course'." },
  ],
  days: [
    // Bench day
    [
      [390, "sleep", "the scholars' hostel", "home_bedroom_sleep", "", ["…did I switch off the water bath?…"]],
      [30, "hygiene", "the scholars' hostel", "home_bathroom_hygiene", "", ["Closed shoes. Lab day."]],
      [30, "eat", "the scholars' hostel", "home_kitchen_eat", "Upma at the hostel mess", ["Fuel. Not food. Fuel."]],
      [45, "commute", "the institute road", "commute_transit", "Cycle down the gulmohar avenue", ["Please let the plants have done something."]],
      [225, "work", "{employer}", "WORK", "Setting up the gel, repeat number three", ["Label everything. Past me never labels.", "Vikram's bench is suspiciously tidy."], [RIVAL]],
      [45, "eat", "the canteen", "cafe_social", "Lemon rice at Kiran's counter", ["Kiran asked how the ragi is. I said 'alive'."], [LOVE]],
      [60, "work", "{employer}", "WORK", "Group meeting with Dr Iyer", ["He's reading my notebook. Twice.", "'Interesting' is not a compliment in this room."], [MENTOR, RIVAL]],
      [255, "work", "{employer}", "WORK", "Bench: the bands come up, faint and wrong", ["That band should not be there.", "Run it again. It's always 'run it again'."]],
      [45, "commute", "the institute road", "commute_transit", "", ["Cycling in the dark, thinking about controls."]],
      [60, "eat", "the scholars' hostel", "home_kitchen_eat", "Mess dinner, the late sitting", ["Sambar thinner than my results."]],
      [90, "study", "the scholars' hostel", "home_living_leisure", "Two papers from a lab in Hyderabad", ["They did it in six months. With money."]],
      [75, "leisure", "the scholars' hostel", "home_living_leisure", "Balcony, tea, the animal house lights", ["Nothing to pipette. Lovely."]],
      [90, "sleep", "the scholars' hostel", "home_bedroom_sleep", "", ["…the negative control…"]],
    ],
    // Writing day
    [
      [420, "sleep", "the scholars' hostel", "home_bedroom_sleep", "", ["…five more minutes…"]],
      [30, "hygiene", "the scholars' hostel", "home_bathroom_hygiene", "", ["Awake enough for data."]],
      [30, "eat", "the scholars' hostel", "home_kitchen_eat", "Idli and a boiled egg", ["Protein. Like the gel wants."]],
      [45, "commute", "the institute road", "commute_transit", "", ["The gulmohars are dropping red everywhere."]],
      [195, "work", "{employer}", "WORK", "Watering and scoring two hundred seedlings", ["Tray six looks happy. Don't get attached.", "Count them. Then count them again."]],
      [60, "eat", "the canteen", "restaurant_eat", "Curd rice with Tanvi and her fly stories", ["Her flies misbehave too. That helps."], [FRIEND]],
      [240, "work", "{employer}", "WORK", "Experiment log and the fellowship report", ["Write what happened. Not what I wanted.", "Eighteen months in four pages."]],
      [60, "study", "the institute library", "library_study", "Back volumes, third stack", ["Someone tried this in 1987. It didn't work then."]],
      [45, "commute", "the institute road", "commute_transit", "", ["Legs, do your one job."]],
      [60, "exercise", "the campus", "park_walk", "A run round the experimental fields", ["The ragi doesn't care how fast I am."]],
      [60, "eat", "the scholars' hostel", "home_kitchen_eat", "Chapati and egg curry", ["Egg curry night. Morale is high."]],
      [90, "leisure", "the scholars' hostel", "home_living_leisure", "A call from Maa", ["No Maa, not that kind of doctor."], [PARENT]],
      [105, "sleep", "the scholars' hostel", "home_bedroom_sleep", "", ["…figure two needs error bars…"]],
    ],
    // Weekend time-point
    [
      [450, "sleep", "the scholars' hostel", "home_bedroom_sleep", "", ["…plants don't know it's Sunday…"]],
      [30, "hygiene", "the scholars' hostel", "home_bathroom_hygiene", "", ["Weekend. In theory."]],
      [45, "eat", "the scholars' hostel", "home_kitchen_eat", "Sunday dosa at the mess", ["The one thing the mess does well."]],
      [60, "chores", "the scholars' hostel", "home_chores", "Lab coat in a bucket of bleach", ["That stain is older than my project."]],
      [45, "commute", "the institute road", "commute_transit", "", ["The whole campus to myself."]],
      [210, "work", "{employer}", "WORK", "Weekend time-point: harvest and freeze", ["Miss this window and it's three weeks gone.", "Quiet lab. Just me and the minus-eighty."]],
      [60, "eat", "the canteen", "cafe_social", "Egg dosa; Kiran opens Sundays for the fellows", ["Kiran says the canteen is 'also research'."], [LOVE]],
      [120, "work", "{employer}", "WORK", "Extraction, the fiddly part", ["Don't sneeze. Don't even think of sneezing."]],
      [45, "commute", "the institute road", "commute_transit", "", ["Done by four. Is this what freedom is?"]],
      [75, "socialize", "the hostel terrace", "bar_social", "Tea on the terrace with Tanvi and the fly people", ["Everyone's experiment failed this week. Cheers."], [FRIEND]],
      [60, "eat", "the scholars' hostel", "home_kitchen_eat", "Maggi with an actual vegetable in it", ["A capsicum. I'm practically a chef."]],
      [120, "leisure", "the scholars' hostel", "home_living_leisure", "A film on the laptop, start to finish", ["Not one thought about ragi. Almost."]],
      [120, "sleep", "the scholars' hostel", "home_bedroom_sleep", "", ["…group meeting tomorrow…"]],
    ],
  ],
  notable: [
    { title: () => "Dr Iyer wrote 'repeat this' beside a result, and underlined it", text: (n) => `From him, that is very nearly applause. ${n} has photographed the page.`, importance: 3, statDeltas: { mood: 9 } },
    { title: () => "The fellowship is three months late", text: (n) => `The accounts section said the file was 'in process', and ${n} borrowed from Tanvi for the mess bill.`, importance: 2, statDeltas: { money: -2500, mood: -5 } },
    { title: () => "The minus-eighty freezer failed overnight", text: (n) => `Six weeks of samples went soft in the dark. ${n} stood in front of the open door for a full minute before fetching the mop.`, importance: 3, statDeltas: { mood: -12 } },
    { title: () => "Vikram presented the group's data as his own", text: (n) => `Vikram said 'my preliminary findings' over a slide of ${n}'s seedlings, and ${n} said nothing, and is still annoyed about the nothing.`, importance: 2, statDeltas: { mood: -8 } },
    { title: (t) => t.firstWin, text: (n) => `${n} checked the labels four times, then walked up a floor to show Tanvi before anyone else.`, importance: 3, statDeltas: { mood: 13 } },
  ],
  crossroads: [
    {
      prompt: (n, t) => `The key result held twice and failed on the third repeat, a week before ${t.bigJob}. If two outlier trays are left out as 'contaminated', the figure is clean and the fellowship is safe. Nobody else has seen the third notebook page. Vikram has noticed ${n} staring at it.`,
      presenter: RIVAL,
      line: () => "Two bad trays? Call them contaminated. Everyone trims a little, yaar.",
      expiresAfterMin: 480,
      options: [
        { id: "a", label: "Drop the two outlier trays", risk: "medium", hint: "A clean figure that is not quite true" },
        { id: "b", label: "Report all three repeats as they are", risk: "low", hint: "Honest, messy, a week before the review" },
        { id: "c", label: "Ask for a month to repeat it", risk: "medium", hint: "Dr Iyer does not like delays" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `The figure was clean and the review committee nodded it through. The fellowship is renewed. The third notebook page is still there, in ${n}'s own handwriting, and ${n} reads it more often than is comfortable.`,
            statDeltas: { mood: -8, money: 3000 },
            people: { [RIVAL]: 5 },
          },
          bad: {
            narrative: (n) => `Dr Iyer read the notebook twice, as he always does, and found the page. He did not raise his voice. He asked ${n} to redraw the figure with every tray in it, in front of him, and has checked ${n}'s raw data personally ever since.`,
            statDeltas: { mood: -16 },
            people: { [MENTOR]: -14, [RIVAL]: -3 },
            effect: { kind: "heartbroken", days: 1 },
          },
          badChance: 0.5,
        },
        b: {
          narrative: (n) => `${n} showed all three repeats, error bars like goalposts. The committee asked hard questions and renewed for one year instead of two. Dr Iyer, leaving, said: 'An ugly true figure. Good. Now find out why.'`,
          statDeltas: { mood: 9 },
          people: { [MENTOR]: 10 },
        },
        c: {
          good: {
            narrative: (n) => `Dr Iyer grumbled and gave three weeks. The fourth and fifth repeats agreed with the first two; the third had been a failing growth chamber. The review was late, the result is real, and ${n} has slept properly for the first time this month.`,
            statDeltas: { mood: 13, energy: -10 },
            people: { [MENTOR]: 7 },
            effect: { kind: "inspired", days: 1 },
          },
          bad: {
            narrative: (n) => `The month produced two more repeats that disagreed with each other and with everything before them. The effect, whatever it was, is gone. ${n} wrote 'not reproducible' in the notebook and sat with the pen for a while.`,
            statDeltas: { mood: -13, energy: -12 },
            people: { [MENTOR]: 3 },
          },
          badChance: 0.4,
        },
      },
    },
    {
      prompt: (n) => `A lab in Hyderabad is rumoured to be a month from publishing the same finding. Dr Iyer wants one more season of field data before submitting anywhere. A decent journal has an open call that closes on Friday, and ${n}'s fellowship review counts papers, not seasons.`,
      presenter: MENTOR,
      line: () => "One more season. I will not put my name on half a story.",
      expiresAfterMin: 420,
      options: [
        { id: "a", label: "Push to submit by Friday", risk: "medium", hint: "First, or wrong, or both" },
        { id: "b", label: "Post a preprint and keep working", risk: "low", hint: "A flag in the ground, no paper yet" },
        { id: "c", label: "Wait for the field season", risk: "low", hint: "The full story, possibly second" },
      ],
      defaultOptionId: "c",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `${n} argued for an hour and Dr Iyer, astonishingly, gave way. They submitted with nine minutes to spare. It came back with minor revisions, and the Hyderabad paper, when it appeared, cited theirs.`,
            statDeltas: { mood: 16, energy: -14 },
            people: { [MENTOR]: 4 },
            effect: { kind: "inspired", days: 1 },
          },
          bad: {
            narrative: (n) => `${n} pushed, and Dr Iyer signed with visible reluctance. Reviewer two asked for exactly the field data he had wanted, in three unkind paragraphs. Rejected. He left the reviews on ${n}'s bench without a note.`,
            statDeltas: { mood: -13, energy: -12 },
            people: { [MENTOR]: -8 },
          },
          badChance: 0.5,
        },
        b: {
          narrative: (n) => `Dr Iyer distrusts preprints on principle and agreed to one on the grounds that it was 'not a real publication'. It is dated, public and theirs. Two strangers have already written with questions, which feels like being a scientist.`,
          statDeltas: { mood: 9 },
          people: { [MENTOR]: 2 },
        },
        c: {
          narrative: (n) => `${n} waited. The Hyderabad paper came out in the monsoon. Theirs came out the following spring with a full season of field data, was called 'the definitive study' by one reviewer, and counted for nothing at the fellowship review in between.`,
          statDeltas: { mood: -5 },
          people: { [MENTOR]: 6 },
        },
      },
    },
    {
      prompt: (n) => `The draft manuscript has come round, and the author list reads Malhotra, then ${n}, then Iyer. ${n} grew every plant and ran every gel; Vikram wrote the introduction and made the figures. He says the order is 'just a convention'. Dr Iyer has not looked at it yet.`,
      presenter: RIVAL,
      line: () => "Author order is just a convention. We both know who did what, right?",
      expiresAfterMin: 420,
      options: [
        { id: "a", label: "Take it to Dr Iyer with the notebooks", risk: "medium", hint: "Settle it properly, and make an enemy" },
        { id: "b", label: "Ask Vikram for joint first authorship", risk: "low", hint: "An asterisk and a footnote" },
        { id: "c", label: "Let the author order stand", risk: "low", hint: "Peace at the bench, second on the paper" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `${n} put eighteen months of notebooks on Dr Iyer's desk. He read them twice. The next draft had ${n}'s name first and nobody discussed it. Vikram has moved his pipettes to the far end of the bench.`,
            statDeltas: { mood: 12 },
            people: { [MENTOR]: 7, [RIVAL]: -12 },
          },
          bad: {
            narrative: (n) => `Dr Iyer heard them both out and said that a lab which fights over names produces nothing worth putting a name on. The order stayed. Vikram is icily polite now, which is worse than before.`,
            statDeltas: { mood: -11 },
            people: { [MENTOR]: -4, [RIVAL]: -10 },
          },
          badChance: 0.4,
        },
        b: {
          narrative: (n) => `${n} asked, plainly, at the bench. Vikram sighed like a man being generous and added the asterisk: 'these authors contributed equally'. It is not the whole truth, but it is printed, and it will count.`,
          statDeltas: { mood: 5 },
          people: { [RIVAL]: -3 },
        },
        c: {
          narrative: (n) => `${n} let it go. The paper came out with Malhotra et al. on the first line, and at the next conference a stranger congratulated Vikram on 'his lovely seedling work' while ${n} held both their coffees.`,
          statDeltas: { mood: -10 },
          people: { [RIVAL]: 4 },
        },
      },
    },
    {
      prompt: (n) => `The extraction has to be finished tonight or three weeks of samples are lost. The fume hood's exhaust has been rattling all day and the engineer comes on Monday. The solvent is chloroform, the lab is empty, and the only other hood is locked in Vikram's bay. Tanvi has rung from upstairs to say she is leaving.`,
      presenter: "phone",
      line: () => "Tanvi: I'm heading out. You're not using that broken hood alone, are you?",
      expiresAfterMin: 360,
      options: [
        { id: "a", label: "Run it in the faulty hood tonight", risk: "high", hint: "Samples saved, alone, with chloroform" },
        { id: "b", label: "Ask Tanvi to stay and use her floor's hood", risk: "low", hint: "Slower, and you owe her a dinner" },
        { id: "c", label: "Freeze the samples and lose the time-point", risk: "low", hint: "Three weeks gone, lungs intact" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `The fan rattled and held. ${n} worked fast with the sash low and the windows open, finished at eleven with a headache, and labelled the last tube with real satisfaction. Three weeks of work, safe in the freezer.`,
            statDeltas: { mood: 8, energy: -12, health: -3 },
          },
          bad: {
            narrative: (n) => `The exhaust stopped halfway through, quietly. ${n} noticed only when the labels began to swim, got to the corridor, and sat on the floor until the night guard found them. A night under observation, a week of cough, and a safety memo with ${n}'s name in it.`,
            statDeltas: { health: -25, mood: -12, energy: -15, money: -2500 },
            people: { [MENTOR]: -6, [FRIEND]: 3 },
            healthRisk: 0.08,
            effect: { kind: "bandaged", days: 2 },
          },
          badChance: 0.4,
          fatalChance: 0.08,
          fatalNarrative: (n) => `The exhaust fan failed without a sound, in a closed lab, late on a Friday. ${n} must have felt only tired, and sat down at the bench for a moment. The night guard does his round at two. By then the tubes were all labelled, in a careful hand, and it was far too late.`,
        },
        b: {
          narrative: (n) => `Tanvi came back up the stairs grumbling, unlocked the fly lab's hood and read a novel on a stool while ${n} worked. It took until midnight. The samples are safe, and Tanvi has chosen the restaurant: it is not a cheap one.`,
          statDeltas: { mood: 7, energy: -10, money: -900, social: 6 },
          people: { [FRIEND]: 7 },
        },
        c: {
          narrative: (n) => `${n} froze the lot, wrote 'time-point lost: hood unsafe' in the notebook, and cycled home in a temper. Dr Iyer read the entry on Monday, twice, and had the engineer in before lunch.`,
          statDeltas: { mood: -6, energy: 4 },
          people: { [MENTOR]: 5 },
        },
      },
    },
    {
      prompt: (n, t) => `A reporter from a city paper has read the institute's press note about the ${t.workplace}'s work and has rung ${n} directly. She is pleasant, quick and on a deadline, and the word she keeps offering back is 'cure'. What the data shows is a slower death in a dish.`,
      presenter: "phone",
      line: () => "Can I write that your lab has found a cure? Readers like a cure.",
      expiresAfterMin: 360,
      options: [
        { id: "a", label: "Give her the cautious version", risk: "low", hint: "Three careful sentences she will probably cut" },
        { id: "b", label: "Let the big headline run", risk: "medium", hint: "Front page of the city section, and not quite true" },
        { id: "c", label: "Send her to Dr Iyer instead", risk: "low", hint: "His lab, his quote, his name in the paper" },
      ],
      defaultOptionId: "a",
      outcomes: {
        a: {
          narrative: (n) => `${n} said 'early', 'in cells' and 'years away' and spelled each one. The piece ran on page seven at four paragraphs, accurate to the last comma. Maa cut it out anyway and has shown it to the entire lane.`,
          statDeltas: { mood: 8 },
          people: { [PARENT]: 6, [MENTOR]: 3 },
        },
        b: {
          good: {
            narrative: (n) => `The headline said 'breakthrough' and the phone did not stop for two days. The director was pleased, which is rare, and the institute's page gained a photograph of ${n} in goggles. ${n} has not yet reread the article all the way through.`,
            statDeltas: { mood: 6, social: 10 },
            people: { [MENTOR]: -3, [RIVAL]: -5 },
          },
          bad: {
            narrative: (n) => `By Monday there were eleven emails from families asking where to bring a patient. ${n} answered every one of them by hand, with the word 'sorry' in each. Dr Iyer put the cutting on the lab notice board without comment, which was comment enough.`,
            statDeltas: { mood: -16, energy: -8 },
            people: { [MENTOR]: -9 },
            effect: { kind: "heartbroken", days: 1 },
          },
          badChance: 0.5,
        },
        c: {
          narrative: (n) => `${n} gave her the extension for Dr Iyer's office. He spoke to her for six minutes and was quoted for one line, which contained the word 'premature'. He told ${n} later that it had been the right call, and that next time ${n} should take it.`,
          statDeltas: { mood: 2 },
          people: { [MENTOR]: 5 },
        },
      },
    },
    {
      prompt: (n) => `${n} booked the confocal microscope for the whole week a month ago, properly, in the register. Tanvi's cell line has chosen this week to behave, and will be past its best by Thursday. There is one microscope and it does not work nights.`,
      presenter: FRIEND,
      line: () => "My cells die by Thursday. You have the confocal all week. Half and half?",
      expiresAfterMin: 420,
      options: [
        { id: "a", label: "Give Tanvi the whole week", risk: "low", hint: "Her experiment saved, yours pushed a month" },
        { id: "b", label: "Split the microscope slot", risk: "low", hint: "Mornings hers, afternoons yours, both rushed" },
        { id: "c", label: "Keep the booking you made", risk: "medium", hint: "By the register, and across a friendship" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          narrative: (n) => `${n} crossed out a week of bookings and wrote Tanvi's initials over them. Her images were the best the floor had seen all year. ${n}'s own samples went back into the minus eighty, and Tanvi has since been paying for every single lunch.`,
          statDeltas: { mood: -3, social: 10 },
          people: { [FRIEND]: 12, [MENTOR]: -2 },
        },
        b: {
          narrative: (n) => `They split it, and overlapped at one o'clock each day with a tiffin between them on the bench outside the dark room. Neither got every image they wanted. Both got enough, and a running argument about whose turn it was to refill the immersion oil.`,
          statDeltas: { mood: 6, energy: -6, social: 6 },
          people: { [FRIEND]: 6 },
        },
        c: {
          good: {
            narrative: (n) => `${n} kept the week and got the full time course, clean, in one run. Tanvi found two free hours on the physics department's microscope and made do. She was cool for a few days and then, being Tanvi, turned up with a plan about something else.`,
            statDeltas: { mood: 4, energy: -6 },
            people: { [FRIEND]: -5, [MENTOR]: 4 },
          },
          bad: {
            narrative: (n) => `${n} kept the week, and on Wednesday the laser tripped and stayed tripped until the engineer came on Friday. Nobody got anything. Tanvi's cells went into the bin, and she ate lunch on another floor for the rest of the month.`,
            statDeltas: { mood: -12, social: -8 },
            people: { [FRIEND]: -12 },
          },
          badChance: 0.35,
        },
      },
    },
    {
      prompt: (n) => `The MSc practical batches have lost their demonstrator and Dr Iyer needs someone at the front of the teaching lab three afternoons a week until March. It pays a little on top of the fellowship. It also costs exactly the hours in which ${n}'s own experiments get done.`,
      presenter: MENTOR,
      line: () => "The MSc practicals need someone. It pays a little. It costs afternoons.",
      expiresAfterMin: 480,
      options: [
        { id: "a", label: "Take all the MSc practicals", risk: "low", hint: "Six thousand a month, and a bench gathering dust" },
        { id: "b", label: "Take half the batches", risk: "low", hint: "Some money, some afternoons, some patience" },
        { id: "c", label: "Protect the bench time", risk: "medium", hint: "The thesis moves. Dr Iyer notes who said no" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          narrative: (n) => `${n} spent the winter teaching thirty MSc students to pipette without flooding the bench. Two of them were good and one was better than ${n}. The money went home to Maa. The experiments moved to evenings, and then to weekends, and then to a list.`,
          statDeltas: { money: 6000, energy: -12, social: 8, mood: 2 },
          people: { [MENTOR]: 7, [PARENT]: 4 },
        },
        b: {
          narrative: (n) => `${n} took Tuesdays and Thursdays and guarded the other three afternoons like a dog with a bone. A student asked a question about gradients that ${n} could not answer and went away to read, which turned out to matter for chapter two.`,
          statDeltas: { money: 3000, energy: -6, mood: 5, social: 4 },
          people: { [MENTOR]: 4 },
        },
        c: {
          good: {
            narrative: (n) => `${n} said the bench could not spare the hours, and then made sure it was true. By February there were two finished figures on Dr Iyer's desk. He looked at them, then at ${n}, and said only, 'Yes. All right.'`,
            statDeltas: { mood: 10, energy: -8 },
            people: { [MENTOR]: 3 },
            effect: { kind: "inspired", days: 1 },
          },
          bad: {
            narrative: (n) => `${n} said no. Vikram said yes, and now has thirty students who call him sir and a line on his CV. The afternoons ${n} had protected went, mostly, on a centrifuge that needed a part from Hyderabad.`,
            statDeltas: { mood: -8 },
            people: { [MENTOR]: -6, [RIVAL]: -4 },
          },
          badChance: 0.45,
        },
      },
    },
  ],
};

// ---------------------------------------------------------------------------
// Construction (site engineer)
// ---------------------------------------------------------------------------

const construction: Career = {
  track: {
    employer: "Shakti Infra Projects",
    workplace: "site",
    workScene: "office_desk_work",
    jobs: { early: "Junior site engineer", mid: "Project manager", late: "Consulting engineer, three days a week" },
    sideGig: "drawing and supervising a two-storey house for a shopkeeper",
    bigJob: "the fifth-floor slab",
    firstWin: "First slab cast under their own signature",
  },
  home: "A rented room above a hardware shop, twenty minutes from the site",
  backstory: (c) =>
    `${c.name} is ${c.age} and the junior site engineer on a twelve-storey residential tower that Shakti Infra Projects is building on the edge of ${c.city}, which at present is four floors of concrete, a tower crane, and a great deal of mud. ${c.background} ` +
    `The day starts at seven with a helmet, a steel tape and a register. ${first(MENTOR)} Iyer, the project manager, has built half the skyline; he checks every level twice himself and trusts no drawing he has not walked. ` +
    `${first(RIVAL)} Malhotra is the labour contractor, smooth and well dressed, who can always find a reason why the cheaper way is also the correct one. ` +
    `${first(FRIEND)} Deshpande from college is the safety officer on the next site down the road, with a scooty, a whistle and no patience for missing harnesses. Lunch is at the tea stall by the gate, where ${first(LOVE)} feeds eighty workers and one engineer and knows which of them has not been paid. ` +
    `${PARENT} calls every Sunday at ten and asks whether ${c.name} is wearing the helmet. The monsoon is three weeks away, the slab schedule assumes it is six, and ${lower(c.interest)} has to wait for Sunday. ${c.name} likes standing on something that was a drawing last month. It is the rest of it that needs learning.`,
  routines: (c) => ["Cutting chai at the gate stall before the seven o'clock roll call", "Walking every floor before signing the day's register", `${c.interest} on Sundays, if the site is quiet`],
  goals: (c) => [c.ambitious ? "Run a site of their own before thirty" : "Hand over this tower without a single accident", "Learn what the drawings don't teach"],
  fears: ["Someone being hurt on a floor they signed off", "Learning to look away, like everyone else"],
  npcs: [
    { name: MENTOR, role: "colleague", affinity: 20, summary: "Project manager. Has built half the skyline and trusts no drawing he has not walked." },
    { name: FRIEND, role: "friend", affinity: 70, summary: "College friend, safety officer on the next site. A scooty, a whistle, no patience for missing harnesses." },
    { name: LOVE, role: "other", affinity: 25, summary: "Runs the tea stall at the site gate. Feeds eighty workers and knows who has not been paid." },
    { name: RIVAL, role: "rival", affinity: -15, summary: "The labour contractor. Well dressed, and always has a reason why cheaper is also correct." },
    { name: PARENT, role: "family", affinity: 75, summary: "Calls every Sunday at ten. Asks about the helmet first, food second." },
  ],
  days: [
    // Slab casting
    [
      [330, "sleep", "the room above the hardware shop", "home_bedroom_sleep", "", ["…the shutter downstairs goes up at five…"]],
      [30, "hygiene", "the room above the hardware shop", "home_bathroom_hygiene", "", ["Boots by the door. Helmet on the hook."]],
      [30, "eat", "the room above the hardware shop", "home_kitchen_eat", "Tea and four slices of bread", ["Casting day. Eat something solid."]],
      [60, "commute", "the ring road", "commute_transit", "Company bus with the day shift", ["Sky's clear. Stay clear. Please."]],
      [270, "work", "{employer}", "WORK", "Slab casting before the rain", ["Pump's late. The pump is always late.", "Check the cover blocks. Check them again."], [MENTOR]],
      [45, "eat", "the gate tea stall", "cafe_social", "Rice plate at Kiran's stall, with the crew", ["Kiran gave the new boy a second helping.", "Eighty lunches from one stove. How?"], [LOVE]],
      [255, "work", "{employer}", "WORK", "Checking shuttering on the fourth floor", ["That prop is not plumb. I'm not imagining it.", "Raghav sir walked the whole floor himself."], [MENTOR]],
      [60, "work", "the site office", "WORK", "Site office: Vikram's bills against the register", ["His count is six men higher than mine.", "He smiles when he rounds up."], [RIVAL]],
      [60, "commute", "the ring road", "commute_transit", "", ["Cement in my ears. In my ears."]],
      [60, "eat", "the room above the hardware shop", "home_kitchen_eat", "Dal, rice and a fried egg", ["I could eat the plate."]],
      [90, "leisure", "the room above the hardware shop", "home_living_leisure", "Feet up, cricket highlights on the phone", ["Nothing to measure. Wonderful."]],
      [150, "sleep", "the room above the hardware shop", "home_bedroom_sleep", "", ["…did we cover the slab?…"]],
    ],
    // Deliveries and drawings
    [
      [345, "sleep", "the room above the hardware shop", "home_bedroom_sleep", "", ["…five more minutes…"]],
      [30, "hygiene", "the room above the hardware shop", "home_bathroom_hygiene", "", ["Sunburnt neck. Every year."]],
      [30, "eat", "the room above the hardware shop", "home_kitchen_eat", "Poha from the cart downstairs", ["Extra lemon. He knows."]],
      [60, "commute", "the ring road", "commute_transit", "", ["Three cement mixers ahead. All ours, I hope."]],
      [255, "work", "{employer}", "WORK", "Roll call, then curing and cube tests", ["Seven-day strength is fine. Breathe.", "Who moved the level marks?"]],
      [60, "eat", "the dhaba on the highway", "restaurant_eat", "Dhaba lunch with Tanvi between sites", ["She fined her own contractor today.", "I should be more like her."], [FRIEND]],
      [240, "work", "{employer}", "WORK", "Steel delivery: counting every bundle", ["Twelve-mm bars, two bundles short. Again.", "The driver wants me to sign and smile."], [RIVAL]],
      [60, "commute", "the ring road", "commute_transit", "", ["Asleep before the second flyover."]],
      [60, "exercise", "the gym by the bus stand", "gym_workout", "The gym by the bus stand, forty minutes", ["I lift steel all day and pay to lift more."]],
      [60, "eat", "the room above the hardware shop", "home_kitchen_eat", "Roti and egg curry", ["Decent. I'm getting better at this."]],
      [105, "leisure", "the room above the hardware shop", "home_living_leisure", "Revised drawings spread on the bed", ["They've moved a column. On paper it's easy."]],
      [135, "sleep", "the room above the hardware shop", "home_bedroom_sleep", "", ["…bar bending schedule…"]],
    ],
    // Half-day Saturday
    [
      [420, "sleep", "the room above the hardware shop", "home_bedroom_sleep", "", ["…half day. Slept through the shutter…"]],
      [30, "hygiene", "the room above the hardware shop", "home_bathroom_hygiene", "", ["The dust never fully leaves."]],
      [45, "eat", "the room above the hardware shop", "home_kitchen_eat", "Aloo paratha and curd", ["A breakfast with a chair in it."]],
      [60, "commute", "the ring road", "commute_transit", "", ["Clouds building in the west. Hm."]],
      [225, "work", "{employer}", "WORK", "Wage day: muster roll and a long queue", ["Every thumbprint is a family.", "Vikram's envelopes feel thin again."], [RIVAL]],
      [60, "eat", "the gate tea stall", "cafe_social", "Tea and bhajiya at the gate", ["Kiran is counting who didn't eat today."], [LOVE]],
      [60, "commute", "the ring road", "commute_transit", "", ["Half a Saturday. Riches."]],
      [75, "chores", "the room above the hardware shop", "home_chores", "Washing a week of site clothes", ["The water goes grey, then greyer."]],
      [60, "shopping", "the market", "shop_groceries", "Vegetables, soap and new socks", ["Safety boots eat socks."]],
      [105, "socialize", "the tea stall by the lake", "cafe_social", "Chai and site gossip with Tanvi", ["She has photos of a scaffold. Horrifying.", "We're the only two who find this funny."], [FRIEND]],
      [60, "eat", "the room above the hardware shop", "home_kitchen_eat", "Egg fried rice from the corner", ["Saturday treat."]],
      [120, "leisure", "the room above the hardware shop", "home_living_leisure", "A film, and Maa's call early", ["Yes Maa. On my head. All day."], [PARENT]],
      [120, "sleep", "the room above the hardware shop", "home_bedroom_sleep", "", ["…no roll call tomorrow…"]],
    ],
  ],
  notable: [
    { title: () => "Raghav sir signed the pour card without re-measuring", text: (n) => `He looked at ${n}'s levels, looked at ${n}, and signed. It has never happened before.`, importance: 3, statDeltas: { mood: 10 } },
    { title: () => "The first monsoon shower came early", text: (n) => `Twenty minutes of rain on a slab cast that morning. ${n} and six men held tarpaulin down with their hands.`, importance: 2, statDeltas: { mood: -5, energy: -6 } },
    { title: () => "The crew sent up a glass of tea, unasked", text: (n) => `The mason's wife brought it to the fourth floor herself. ${n} has understood this to be a promotion.`, importance: 2, statDeltas: { mood: 8, social: 5 } },
    { title: () => "Vikram's bill was six men too many", text: (n) => `${n} struck them off against the register. Vikram laughed it off, pleasantly, and has not forgotten.`, importance: 2, statDeltas: { mood: -4 } },
    { title: (t) => t.firstWin, text: (n) => `${n} stood on it the next morning before roll call, alone, and sent Maa a photograph of two boots on grey concrete.`, importance: 3, statDeltas: { mood: 12 } },
  ],
  crossroads: [
    {
      prompt: (n, t) => `It rained all night and the basement excavation has a metre of water in it. The retaining side is weeping mud. Head office wants the footing steel checked today so ${t.bigJob} stays on schedule, and Vikram's men are already at the top of the ladder, waiting for ${n} to go down first.`,
      presenter: RIVAL,
      line: () => "Little water only, engineer saab. You go down, my men will follow.",
      expiresAfterMin: 360,
      options: [
        { id: "a", label: "Go down into the flooded pit", risk: "high", hint: "Schedule kept, under a wet earth wall" },
        { id: "b", label: "Pump it out and shore the side first", risk: "low", hint: "A day lost, and a call from head office" },
        { id: "c", label: "Stop work and send for Raghav sir", risk: "low", hint: "His decision, his signature" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `${n} went down in gumboots with a torch and checked every bar in forty minutes, with one eye on the wall. It held. The pour went ahead on schedule, and ${n}'s hands did not stop shaking until lunch.`,
            statDeltas: { mood: 4, energy: -12 },
            people: { [RIVAL]: 5, [MENTOR]: -4 },
          },
          bad: {
            narrative: (n) => `A slab of wet earth came off the side while ${n} was at the far footing. It caught a leg and a shoulder and half buried the ladder. The crew dug with their hands. Six weeks in plaster, and Raghav sir's face at the hospital was worse than the fracture.`,
            statDeltas: { health: -28, mood: -12, energy: -15, money: -5000 },
            people: { [MENTOR]: -6, [FRIEND]: 3 },
            healthRisk: 0.08,
            effect: { kind: "bandaged", days: 2 },
          },
          badChance: 0.4,
          fatalChance: 0.08,
          fatalNarrative: (n) => `The whole retaining side let go at once, the way wet earth does, without a sound until it was already moving. ${n} was at the far footing with the torch. It took the crew and the excavator two hours, and the site has been closed since.`,
        },
        b: {
          narrative: (n) => `${n} had two pumps running by eight and timber shoring in by evening. Head office rang twice about the day. The steel was checked the next morning on dry ground, and the wall, shored, did not weep.`,
          statDeltas: { mood: 5, energy: -10 },
          people: { [MENTOR]: 7, [RIVAL]: -4 },
        },
        c: {
          narrative: (n) => `${n} stopped the work and rang. Raghav sir arrived in forty minutes, looked into the pit for ten seconds, and said: 'Nobody goes down.' Then, quieter: 'Next time you may say that yourself.'`,
          statDeltas: { mood: 3 },
          people: { [MENTOR]: 4, [RIVAL]: -3 },
        },
      },
    },
    {
      prompt: (n) => `The cement for the next pour has arrived and forty bags are a cheaper grade than the one on the drawings. Vikram says the supplier 'made a mistake' that suits everyone, that the columns are over-designed anyway, and that there is an envelope for ${n} in the site office drawer.`,
      presenter: RIVAL,
      line: () => "Columns are over-designed anyway. There's an envelope in your drawer.",
      expiresAfterMin: 420,
      options: [
        { id: "a", label: "Reject the cement and log it", risk: "medium", hint: "A day's delay, and a contractor who remembers" },
        { id: "b", label: "Use it only for the compound wall", risk: "low", hint: "No delay, nothing structural" },
        { id: "c", label: "Sign for it and take the envelope", risk: "medium", hint: "Easy money in a drawer" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `${n} wrote 'rejected: wrong grade' across the challan and sent the lorry back. Raghav sir read the site diary that evening and initialled the entry twice. The right cement came the next day, with a new and very quiet supplier.`,
            statDeltas: { mood: 10 },
            people: { [MENTOR]: 10, [RIVAL]: -9 },
          },
          bad: {
            narrative: (n) => `${n} sent the lorry back. The replacement took four days, the pour slipped into the first rain, and Vikram's men have developed a sudden difficulty hearing ${n}'s instructions.`,
            statDeltas: { mood: -8, energy: -8 },
            people: { [MENTOR]: 5, [RIVAL]: -12 },
          },
          badChance: 0.4,
        },
        b: {
          narrative: (n) => `${n} had the forty bags stacked apart, chalked 'COMPOUND WALL ONLY' on the top one, and left the envelope where it lay. Nothing was delayed. Vikram called it 'a very practical solution' and took the envelope back.`,
          statDeltas: { mood: 5 },
          people: { [MENTOR]: 4, [RIVAL]: -2 },
        },
        c: {
          good: {
            narrative: (n) => `${n} signed. The envelope held most of a month's salary in old notes. The cube tests passed, barely, and ${n} checks those four columns every morning now, on the way up, without quite meaning to.`,
            statDeltas: { money: 12000, mood: -10 },
            people: { [RIVAL]: 8 },
          },
          bad: {
            narrative: (n) => `The seven-day cubes failed. Raghav sir traced the batch to the challan and the challan to ${n}'s signature in an afternoon. Four columns were broken out and recast. He has not reported the envelope. He has not spoken to ${n} either.`,
            statDeltas: { money: 12000, mood: -18 },
            people: { [MENTOR]: -16, [RIVAL]: 3 },
            effect: { kind: "heartbroken", days: 2 },
          },
          badChance: 0.45,
        },
      },
    },
    {
      prompt: (n) => `It is wage day and Vikram's envelopes are a week short for the third time. The crew have stopped work on the fourth floor and sent the old mason to speak. Kiran says some of them have been eating on credit for a month. The company pays Vikram on time; ${n} has seen the transfers.`,
      presenter: LOVE,
      line: () => "Half of them are on my credit book. A month now. You're the engineer.",
      expiresAfterMin: 420,
      options: [
        { id: "a", label: "Report the short wages to head office", risk: "medium", hint: "In writing, over the contractor's head" },
        { id: "b", label: "Confront Vikram in the site office", risk: "medium", hint: "Face to face, with the register open" },
        { id: "c", label: "Advance the crew from your own pocket", risk: "low", hint: "This week solved, next week the same" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `${n} sent the muster roll and three weeks of envelopes to head office with a covering note. Accounts began paying the crew directly within the fortnight. The old mason sends up tea every afternoon now, and Kiran's credit book is nearly clean.`,
            statDeltas: { mood: 13, social: 6 },
            people: { [LOVE]: 9, [RIVAL]: -14, [MENTOR]: 5 },
          },
          bad: {
            narrative: (n) => `Head office forwarded the complaint to Vikram 'for his comments'. The crew were paid in full that week and nine of them, including the old mason, were not on the roll the next. ${n} asked where they had gone and was told labour comes and goes.`,
            statDeltas: { mood: -13 },
            people: { [LOVE]: 3, [RIVAL]: -14 },
          },
          badChance: 0.4,
        },
        b: {
          good: {
            narrative: (n) => `${n} put the register on the table and read the numbers aloud. Vikram blamed his accountant, charmingly, and the difference was in the envelopes by evening. It will need watching. But it was paid.`,
            statDeltas: { mood: 9 },
            people: { [LOVE]: 6, [RIVAL]: -7 },
          },
          bad: {
            narrative: (n) => `Vikram heard ${n} out, smiling, and said that engineers come and go on a site but contractors stay. The envelopes were still short. The crew went back to work anyway, because what else is there.`,
            statDeltas: { mood: -10 },
            people: { [RIVAL]: -8, [LOVE]: 2 },
          },
          badChance: 0.45,
        },
        c: {
          narrative: (n) => `${n} drew out most of the month's savings and made up the envelopes on the bonnet of the site jeep. The work restarted by noon. The old mason folded his hands. Kiran said it was kind, and that kindness is not a wage.`,
          statDeltas: { money: -9000, mood: 6, social: 8 },
          people: { [LOVE]: 7 },
        },
      },
    },
    {
      prompt: (n, t) => `A shopkeeper from Maa's town wants someone for ${t.sideGig}, weekends only, for a fee that is nearly three months' salary. The company forbids private work. It would mean no Sundays until the monsoon, and Tanvi points out it would also mean ${n}'s own name on a drawing for the first time.`,
      presenter: FRIEND,
      line: () => "Your own building, with your own name on it. When does that come again?",
      expiresAfterMin: 480,
      options: [
        { id: "a", label: "Design and supervise the house", risk: "medium", hint: "Three months' pay and no Sundays" },
        { id: "b", label: "Draw the plans and nothing more", risk: "low", hint: "A smaller fee, weekends kept" },
        { id: "c", label: "Decline the shopkeeper", risk: "low", hint: "Rest, and the company's rule kept" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `Every Sunday on a night bus, and a two-storey house rising out of a plot between a temple and a tyre shop. The shopkeeper paid in three instalments and garlanded ${n} at the slab ceremony. Maa came to see it and touched the wall.`,
            statDeltas: { money: 14000, mood: 14, energy: -18 },
            people: { [PARENT]: 9, [FRIEND]: 4 },
            effect: { kind: "exhausted", days: 1 },
          },
          bad: {
            narrative: (n) => `Seven Sundays in, ${n} nodded off at the Monday roll call and Raghav sir asked why. He does not mind ambition, he said; he minds a tired engineer on his fourth floor. The shopkeeper found someone local to finish.`,
            statDeltas: { money: 6000, mood: -9, energy: -20 },
            people: { [MENTOR]: -8 },
            effect: { kind: "exhausted", days: 2 },
          },
          badChance: 0.4,
        },
        b: {
          narrative: (n) => `${n} drew the house over four evenings, on the bed, with a borrowed drafting board, and posted the sheets with a list of things the mason must not be allowed to change. The fee was modest. The title block says 'Designed by', and then the name.`,
          statDeltas: { money: 5000, mood: 9, energy: -7 },
          people: { [PARENT]: 5, [FRIEND]: 3 },
        },
        c: {
          narrative: (n) => `${n} said no and slept through three Sundays in a row. The shopkeeper's house went up to somebody else's drawing; Maa says the staircase is too steep, and mentions it most weeks.`,
          statDeltas: { energy: 8, mood: -3 },
          people: { [PARENT]: -2, [FRIEND]: -2 },
        },
      },
    },
    {
      prompt: (n) => `One of the women on the head-load gang brings her daughter to site because there is nowhere else to leave her. The girl is about four and fearless, and this morning she was found playing with bar offcuts directly under the hoist. Kiran, at the tea stall by the gate, saw it too.`,
      presenter: LOVE,
      line: () => "That little one is under the hoist again. Somebody will have to say it.",
      expiresAfterMin: 420,
      options: [
        { id: "a", label: "Send the child off the site", risk: "low", hint: "By the rule book, and her mother loses the day's wage" },
        { id: "b", label: "Set up a corner by the site office", risk: "low", hint: "A tarpaulin, a mat, and fifteen hundred rupees" },
        { id: "c", label: "Take it up with the contractor", risk: "medium", hint: "It is his labour, and his answer may be short" },
      ],
      defaultOptionId: "b",
      outcomes: {
        a: {
          narrative: (n) => `${n} said the child could not be on site, and said it as gently as a hard hat allows. The mother did not come the next day, or the one after. The gang worked a woman short for a week, and nobody said why within ${n}'s hearing.`,
          statDeltas: { mood: -10, social: -5 },
          people: { [LOVE]: -4 },
        },
        b: {
          narrative: (n) => `${n} had a tarpaulin strung behind the site office and bought a mat, a slate and a tin of biscuits. By Friday there were five children on the mat and the watchman's mother minding them for a cup of tea an hour. Kiran sends over the broken rusks, free.`,
          statDeltas: { money: -1500, mood: 14, social: 8 },
          people: { [LOVE]: 8, [MENTOR]: 3 },
        },
        c: {
          good: {
            narrative: (n) => `Vikram listened, sighed, and then surprised everyone by sending two sheets of ply and a carpenter. 'An accident costs more than a shed,' he said, as if it had been his idea. It is known on site as Vikram's creche, and ${n} lets it be.`,
            statDeltas: { mood: 9 },
            people: { [RIVAL]: 5, [LOVE]: 4 },
          },
          bad: {
            narrative: (n) => `Vikram said that he ran a building site and not a school, and that the mother could be replaced by noon. She was. ${n} saw the little girl at the gate once more, holding a bar offcut like a doll, and then not again.`,
            statDeltas: { mood: -14 },
            people: { [RIVAL]: -6, [LOVE]: -3 },
            effect: { kind: "heartbroken", days: 1 },
          },
          badChance: 0.45,
        },
      },
    },
    {
      prompt: (n) => `The owner of the third-floor flat has rung ${n} directly. He would like his balcony a metre and a half deeper than the sanctioned drawing, 'while the shuttering is up anyway', and has offered to make it worth everybody's while. The cantilever was not designed for it.`,
      presenter: "phone",
      line: () => "Just a little more balcony, beta. Who is going to come and measure?",
      expiresAfterMin: 420,
      options: [
        { id: "a", label: "Build the extra balcony", risk: "medium", hint: "A happy client, an envelope, and steel that was not designed for it" },
        { id: "b", label: "Refuse without revised drawings", risk: "low", hint: "A flat no, and a client who knows the director" },
        { id: "c", label: "Send it to Raghav sir in writing", risk: "low", hint: "On record, off your desk" },
      ],
      defaultOptionId: "c",
      outcomes: {
        a: {
          good: {
            narrative: (n) => `${n} added two bars by eye and had it cast. The owner sent an envelope and a box of mangoes. The balcony is there, and ${n} looks up at it every single time the site jeep passes, and counts the plant pots on it.`,
            statDeltas: { money: 12000, mood: -8 },
            people: { [MENTOR]: -4 },
          },
          bad: {
            narrative: (n) => `A hairline crack showed at the root of the slab within the month. Raghav sir had it propped, measured and broken out at the company's cost, and asked ${n} one question in the site office with the door shut. The envelope went back, with interest.`,
            statDeltas: { money: -9000, mood: -18, energy: -8 },
            people: { [MENTOR]: -12 },
          },
          badChance: 0.45,
        },
        b: {
          narrative: (n) => `${n} said it could be done the day a stamped drawing arrived and not a day before. The owner rang the director. The director rang Raghav sir. Raghav sir rang nobody, and the balcony was cast at the sanctioned size on Thursday.`,
          statDeltas: { mood: 6, energy: -4 },
          people: { [MENTOR]: 6 },
        },
        c: {
          narrative: (n) => `${n} wrote four lines to Raghav sir with the flat number and the dimension asked for. He replied with two words, 'Not approved', and copied the owner. It took a day, cost nothing, and ${n}'s name is nowhere on the refusal.`,
          statDeltas: { mood: 4 },
          people: { [MENTOR]: 4 },
        },
      },
    },
    {
      prompt: (n) => `The fifth-floor slab is ready to pour and the weather office gives two dry days, both of them Dussehra. Half the crew has tickets home. Raghav sir wants the concrete in before the next spell of rain, and he wants ${n} standing on the deck while it goes in.`,
      presenter: MENTOR,
      line: () => "The pour cannot wait for Dussehra. I need you and thirty men on the day.",
      expiresAfterMin: 480,
      options: [
        { id: "a", label: "Work the festival at double wages", risk: "medium", hint: "The slab cast dry, and thirty families short a father" },
        { id: "b", label: "Pour through the night before", risk: "medium", hint: "Everyone home by morning, if the pump behaves" },
        { id: "c", label: "Push the pour to after the festival", risk: "low", hint: "The crew goes home. The sky may not wait" },
      ],
      defaultOptionId: "c",
      outcomes: {
        a: {
          narrative: (n) => `${n} argued the double wage out of head office and stood on the deck from six to six. The slab went in dry and level. In the evening somebody hung a marigold string on the mixer, and the men ate jalebi off a cement bag with grey hands.`,
          statDeltas: { energy: -16, mood: 4, money: 2500 },
          people: { [MENTOR]: 8 },
          effect: { kind: "exhausted", days: 1 },
        },
        b: {
          good: {
            narrative: (n) => `They started at eight under four halogen lamps and the last bucket went in at ten past five. The crew caught the six o'clock bus with concrete still on their sandals. ${n} slept in the site office through most of Dussehra and did not mind at all.`,
            statDeltas: { energy: -20, mood: 12 },
            people: { [MENTOR]: 6, [LOVE]: 3 },
            effect: { kind: "exhausted", days: 1 },
          },
          bad: {
            narrative: (n) => `The pump choked at two in the morning with a third of the slab to go. They finished by hand, by headlight, and the joint will need watching for a year. Nine men missed their bus. ${n} bought their tickets for the next one and said nothing to head office.`,
            statDeltas: { energy: -24, mood: -10, money: -3000 },
            people: { [MENTOR]: -5 },
            effect: { kind: "exhausted", days: 2 },
          },
          badChance: 0.4,
        },
        c: {
          good: {
            narrative: (n) => `${n} sent the crew home and covered the steel with tarpaulin. The rain held off a day longer than forecast and the slab went in the morning they came back, with sweets from four districts stacked on the site office table.`,
            statDeltas: { mood: 10, energy: 6, social: 6 },
            people: { [MENTOR]: -2 },
          },
          bad: {
            narrative: (n) => `${n} sent the crew home. It rained for six days from the evening of Dussehra and the shuttering had to be struck, dried and reset. Raghav sir did not raise his voice. He simply wrote the new handover date on the board and underlined it twice.`,
            statDeltas: { mood: -10, energy: -6 },
            people: { [MENTOR]: -8 },
          },
          badChance: 0.4,
        },
      },
    },
  ],
};

export const INDIA_CAREERS: Partial<Record<Profession, Career>> = { student, teacher, doctor, scientist, construction };
