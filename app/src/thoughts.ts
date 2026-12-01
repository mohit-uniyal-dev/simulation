import type { Needs } from "@sim/shared";

export type MoodState = "exhausted" | "hungry" | "low" | "lonely" | "great" | "okay";

/** The single feeling that most colours what the character is thinking. */
export function moodState(needs: Needs): MoodState {
  if (needs.energy < 25) return "exhausted";
  if (needs.hunger < 25) return "hungry";
  if (needs.mood < 30) return "low";
  if (needs.social < 20) return "lonely";
  if (needs.mood > 75 && needs.energy > 55) return "great";
  return "okay";
}

const ACTIVITY_THOUGHTS: Record<string, string[]> = {
  sleep: ["Zzz…", "…five more minutes…", "…was that the alarm?…"],
  eat: ["Mmm. Needed this.", "Should have made more.", "Okay, this is good."],
  work: ["Focus. Just one more email.", "Is it lunch yet?", "This actually might work."],
  commute: ["Same faces every morning.", "Should've left earlier.", "Good song. Turning it up."],
  exercise: ["One more set. Come on.", "Why do I do this?", "Feeling stronger already."],
  socialize: ["Ha! I needed that laugh.", "I should do this more.", "So good to catch up."],
  leisure: ["Finally, some me time.", "Just one more episode.", "This is the life."],
  hygiene: ["Fresh start.", "Where did I put my keys?", "Looking alright today."],
  chores: ["It never ends, does it.", "Clean place, clear head.", "Who made this mess? Me."],
  shopping: ["Do I need this? No. Buying it.", "Forgot the list again.", "Ooh, that's on offer."],
  study: ["Okay, this is starting to click.", "Read that line three times.", "Brain is full."],
  rest: ["Just a little sit down.", "Ahh. That's better.", "Nothing to do. Perfect."],
};

const MOOD_THOUGHTS: Record<MoodState, string[]> = {
  exhausted: ["I'm running on empty.", "So… tired…", "I need a proper night's sleep."],
  hungry: ["I'm starving.", "When did I last eat?", "Is that my stomach?"],
  low: ["Rough day.", "Feeling a bit flat.", "I could use some good news."],
  lonely: ["I haven't seen anyone in ages.", "Should I call someone?", "It's quiet lately."],
  great: ["Today is a good day!", "I feel fantastic.", "Everything's going my way."],
  okay: ["Not bad. Not bad at all.", "Wonder what's next.", "Doing alright."],
};

const REACTIONS: Record<MoodState, string[]> = {
  exhausted: ["😩 *sigh* …not now, please.", "🥱 Too tired to wave.", "😴 Can it wait?"],
  hungry: ["🤤 Got any snacks?", "😫 Feed me first.", "🍞 Is that food?"],
  low: ["😔 Oh. Hi.", "🙁 Not really in the mood.", "😕 Hey…"],
  lonely: ["🥹 You came to check on me!", "😊 Oh! Company!", "👋 Stay a while?"],
  great: ["👋 Hey! Great to see you!", "😄 Best day in ages!", "🙌 Hi hi hi!"],
  okay: ["🙂 Oh, hello!", "👋 Hi there.", "😌 Just getting on with things."],
};

const SLEEP_REACTIONS = ["😴 Mmph… five more minutes.", "💤 …go away…", "😪 Shh. Sleeping."];

/** An inner-monologue line. Alternates between what they are doing and how they feel. */
export function thoughtFor(activityType: string | null, needs: Needs, n: number): string {
  if (activityType === "sleep") return ACTIVITY_THOUGHTS.sleep![n % 3]!;
  const mood = moodState(needs);
  const byActivity = (activityType && ACTIVITY_THOUGHTS[activityType]) || MOOD_THOUGHTS.okay;
  // Strong feelings take over more often than a neutral mood does.
  const feelingTurn = mood === "okay" ? n % 3 === 2 : n % 2 === 1;
  const pool = feelingTurn ? MOOD_THOUGHTS[mood] : byActivity;
  return pool[Math.floor(n / 2) % pool.length]!;
}

/** What the character says when tapped. */
export function reactionFor(activityType: string | null, needs: Needs, n: number): string {
  const pool = activityType === "sleep" ? SLEEP_REACTIONS : REACTIONS[moodState(needs)];
  return pool[n % pool.length]!;
}
