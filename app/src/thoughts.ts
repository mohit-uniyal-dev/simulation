import type { Needs, StatusEffectKind } from "@sim/shared";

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

/** What a status effect puts in their head. */
const EFFECT_THOUGHTS: Record<StatusEffectKind, string[]> = {
  bandaged: ["Ow. Don't laugh, it hurts to laugh.", "What was I thinking?", "Every stair is a negotiation.", "It only hurts when I breathe."],
  exhausted: ["I could sleep standing up.", "Everything is very far away.", "Just… need… to sit.", "Did I already do this today?"],
  inspired: ["I know exactly what to do next.", "Why didn't I try this sooner?", "Everything feels possible today.", "Write that down. Quick."],
  heartbroken: ["It keeps replaying.", "I should have said something else.", "Food tastes like nothing.", "Don't check the phone again."],
};

/** What running short of money puts in their head. `{unit}` is the everyday word for the currency. */
const FRUGAL_THOUGHTS = [
  "Counting every {unit} until payday...",
  "Walk today. The fare can wait.",
  "How many days until payday?",
  "Tea at home is still tea.",
  "Do not look at the menu prices.",
];

const REACTIONS: Record<MoodState, string[]> = {
  exhausted: ["*sigh* …not now, please.", "Too tired to wave.", "Can it wait?"],
  hungry: ["Got any snacks?", "Feed me first.", "Is that food?"],
  low: ["Oh. Hi.", "Not really in the mood.", "Hey…"],
  lonely: ["You came to check on me!", "Oh! Company!", "Stay a while?"],
  great: ["Hey! Great to see you!", "Best day in ages!", "Hi hi hi!"],
  okay: ["Oh, hello!", "Hi there.", "Just getting on with things."],
};

const EFFECT_REACTIONS: Record<StatusEffectKind, string[]> = {
  bandaged: ["Ow! Careful!", "Gently. Gently!", "That's the sore side."],
  exhausted: ["Mm? Sorry, I drifted off.", "*yawn* What?", "Five minutes. Please."],
  inspired: ["I've had an idea!", "Watch this. Just watch.", "Can't stop, I'm on a roll!"],
  heartbroken: ["…oh. It's you.", "I'm fine. Really.", "Not today."],
};

const SLEEP_REACTIONS = ["Mmph… five more minutes.", "…go away…", "Shh. Sleeping."];

/**
 * An inner-monologue line. Lines written for this moment of the story lead; a status
 * effect takes over half the turns; otherwise it alternates between what they are doing
 * and how they feel.
 */
export function thoughtFor(
  activityType: string | null,
  needs: Needs,
  n: number,
  storyThoughts: string[] = [],
  effect?: StatusEffectKind | null,
  /** Set when money is tight: the everyday word for the currency ("rupee"). */
  shortOf?: string | null,
  /** Lines from the traits they hold; one turns up every fourth thought. */
  traitLines: string[] = [],
): string {
  if (traitLines.length && activityType !== "sleep" && n % 4 === 2) return traitLines[Math.floor(n / 4) % traitLines.length]!;
  if (shortOf && activityType !== "sleep" && n % 3 === 0) return FRUGAL_THOUGHTS[Math.floor(n / 3) % FRUGAL_THOUGHTS.length]!.replace("{unit}", shortOf);
  if (activityType === "sleep") return storyThoughts[n % Math.max(1, storyThoughts.length)] ?? ACTIVITY_THOUGHTS.sleep![n % 3]!;
  if (effect && n % 2 === 1) return EFFECT_THOUGHTS[effect][Math.floor(n / 2) % EFFECT_THOUGHTS[effect].length]!;
  if (storyThoughts.length && n % 3 !== 2) return storyThoughts[Math.floor((n * 2) / 3) % storyThoughts.length]!;
  const mood = moodState(needs);
  const byActivity = (activityType && ACTIVITY_THOUGHTS[activityType]) || MOOD_THOUGHTS.okay;
  const feelingTurn = mood === "okay" ? n % 3 === 2 : n % 2 === 1;
  const pool = feelingTurn ? MOOD_THOUGHTS[mood] : byActivity;
  return pool[Math.floor(n / 2) % pool.length]!;
}

/** What the character says when tapped. */
export function reactionFor(activityType: string | null, needs: Needs, n: number, effect?: StatusEffectKind | null): string {
  const pool = activityType === "sleep" ? SLEEP_REACTIONS : effect ? EFFECT_REACTIONS[effect] : REACTIONS[moodState(needs)];
  return pool[n % pool.length]!;
}
