/** 1 real second = 1 game minute, so 1 real minute = 1 game hour. */
export const REAL_MS_PER_SIM_MINUTE = 1000;
export const SIM_MINUTES_PER_DAY = 1440;
/** One game year is 25 game days (10 real hours): age 22 to 80 takes about 24 real days. */
export const GAME_DAYS_PER_YEAR = 25;
export const DEFAULT_START_AGE_YEARS = 22;
export const MAX_REROLLS = 2;

export const ACTIVITY_TYPES = [
  "sleep",
  "eat",
  "work",
  "commute",
  "exercise",
  "socialize",
  "leisure",
  "hygiene",
  "chores",
  "shopping",
  "study",
  "rest",
] as const;

/** Every scene key the client has an illustrated card for. */
export const SCENE_KEYS = [
  "home_bedroom_sleep",
  "home_kitchen_eat",
  "home_living_leisure",
  "home_bathroom_hygiene",
  "home_chores",
  "office_desk_work",
  "commute_transit",
  "gym_workout",
  "cafe_social",
  "bar_social",
  "park_walk",
  "restaurant_eat",
  "shop_groceries",
  "library_study",
] as const;

export const CAUSE_OF_DEATH_CATEGORIES = [
  "old_age",
  "illness",
  "accident",
  "neglect",
  "risky_decision",
  "story_event",
] as const;

export const ERROR_CODES = [
  "not_found",
  "forbidden",
  "bad_request",
  "decision_expired",
  "character_deceased",
  "reroll_limit",
  "active_character_exists",
  "generation_failed",
] as const;
