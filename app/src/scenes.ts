import { SCENE_KEYS } from "@sim/shared";

export type SceneKey = (typeof SCENE_KEYS)[number];
export type Pose = "standing" | "sitting" | "sleeping" | "walking" | "exercising";

export interface SceneProp {
  emoji: string;
  /** Position as a percentage of the card, measured from the left and from the floor line. */
  left: number;
  bottom: number;
  size: number;
}

export interface SceneDef {
  label: string;
  /** Upper area: a wall indoors, the sky outdoors. */
  backdrop: string;
  floor: string;
  outdoors: boolean;
  props: SceneProp[];
}

/**
 * Placeholder art: each scene is composed from two colour bands and a few props.
 * Replacing a scene with an illustration only needs a change here.
 */
export const SCENES: Record<SceneKey, SceneDef> = {
  home_bedroom_sleep: {
    label: "Bedroom",
    backdrop: "#CFC6E8",
    floor: "#8E7BB5",
    outdoors: false,
    props: [
      { emoji: "🛏️", left: 50, bottom: 0, size: 86 },
      { emoji: "🪟", left: 12, bottom: 42, size: 44 },
      { emoji: "🕯️", left: 84, bottom: 6, size: 26 },
    ],
  },
  home_kitchen_eat: {
    label: "Kitchen",
    backdrop: "#F6E3B4",
    floor: "#D9A65B",
    outdoors: false,
    props: [
      { emoji: "🍳", left: 16, bottom: 30, size: 34 },
      { emoji: "🍽️", left: 66, bottom: 2, size: 40 },
      { emoji: "🪴", left: 88, bottom: 34, size: 30 },
    ],
  },
  home_living_leisure: {
    label: "Living room",
    backdrop: "#F3D9C4",
    floor: "#B98466",
    outdoors: false,
    props: [
      { emoji: "🛋️", left: 54, bottom: 0, size: 84 },
      { emoji: "📺", left: 12, bottom: 20, size: 44 },
      { emoji: "🖼️", left: 82, bottom: 46, size: 32 },
    ],
  },
  home_bathroom_hygiene: {
    label: "Bathroom",
    backdrop: "#CDE9EE",
    floor: "#7FB7C2",
    outdoors: false,
    props: [
      { emoji: "🚿", left: 16, bottom: 34, size: 44 },
      { emoji: "🪞", left: 78, bottom: 40, size: 40 },
      { emoji: "🧼", left: 66, bottom: 2, size: 24 },
    ],
  },
  home_chores: {
    label: "At home",
    backdrop: "#E7E2D2",
    floor: "#A99F82",
    outdoors: false,
    props: [
      { emoji: "🧺", left: 18, bottom: 0, size: 48 },
      { emoji: "🧹", left: 80, bottom: 2, size: 52 },
      { emoji: "🪟", left: 50, bottom: 44, size: 40 },
    ],
  },
  office_desk_work: {
    label: "At work",
    backdrop: "#D5E0EE",
    floor: "#8B9BB3",
    outdoors: false,
    props: [
      { emoji: "🖥️", left: 60, bottom: 14, size: 52 },
      { emoji: "🗂️", left: 14, bottom: 4, size: 38 },
      { emoji: "☕", left: 78, bottom: 16, size: 22 },
      { emoji: "🕘", left: 86, bottom: 52, size: 28 },
    ],
  },
  commute_transit: {
    label: "On the way",
    backdrop: "#BFE0F2",
    floor: "#7C8794",
    outdoors: true,
    props: [
      { emoji: "🚋", left: 30, bottom: 0, size: 88 },
      { emoji: "🏢", left: 82, bottom: 8, size: 64 },
      { emoji: "🚏", left: 62, bottom: 0, size: 40 },
    ],
  },
  gym_workout: {
    label: "Gym",
    backdrop: "#F2CFC4",
    floor: "#5F5B66",
    outdoors: false,
    props: [
      { emoji: "🏋️", left: 16, bottom: 0, size: 56 },
      { emoji: "💧", left: 84, bottom: 4, size: 24 },
      { emoji: "🪞", left: 70, bottom: 36, size: 44 },
    ],
  },
  cafe_social: {
    label: "Cafe",
    backdrop: "#EAD3B8",
    floor: "#9C6B48",
    outdoors: false,
    props: [
      { emoji: "☕", left: 62, bottom: 12, size: 34 },
      { emoji: "🥐", left: 76, bottom: 10, size: 26 },
      { emoji: "🪴", left: 10, bottom: 2, size: 48 },
      { emoji: "💬", left: 72, bottom: 54, size: 30 },
    ],
  },
  bar_social: {
    label: "Bar",
    backdrop: "#5A4470",
    floor: "#33273F",
    outdoors: false,
    props: [
      { emoji: "🍹", left: 64, bottom: 12, size: 34 },
      { emoji: "🎶", left: 20, bottom: 50, size: 30 },
      { emoji: "💡", left: 82, bottom: 58, size: 28 },
    ],
  },
  park_walk: {
    label: "Park",
    backdrop: "#BFE5F5",
    floor: "#7FBF7A",
    outdoors: true,
    props: [
      { emoji: "🌳", left: 14, bottom: 4, size: 86 },
      { emoji: "🌳", left: 88, bottom: 10, size: 62 },
      { emoji: "🪑", left: 66, bottom: 0, size: 38 },
      { emoji: "🐦", left: 58, bottom: 60, size: 20 },
    ],
  },
  restaurant_eat: {
    label: "Restaurant",
    backdrop: "#F1C9B5",
    floor: "#9E4F45",
    outdoors: false,
    props: [
      { emoji: "🍝", left: 64, bottom: 10, size: 38 },
      { emoji: "🕯️", left: 78, bottom: 12, size: 24 },
      { emoji: "🖼️", left: 16, bottom: 46, size: 34 },
    ],
  },
  shop_groceries: {
    label: "Shop",
    backdrop: "#DDEED0",
    floor: "#9DB48A",
    outdoors: false,
    props: [
      { emoji: "🛒", left: 66, bottom: 0, size: 56 },
      { emoji: "🥦", left: 14, bottom: 30, size: 30 },
      { emoji: "🍞", left: 28, bottom: 30, size: 30 },
      { emoji: "🧀", left: 86, bottom: 34, size: 26 },
    ],
  },
  library_study: {
    label: "Library",
    backdrop: "#E3D5BE",
    floor: "#7C5E43",
    outdoors: false,
    props: [
      { emoji: "📚", left: 14, bottom: 22, size: 52 },
      { emoji: "📖", left: 64, bottom: 12, size: 32 },
      { emoji: "💡", left: 84, bottom: 50, size: 26 },
    ],
  },
};

const FALLBACK: SceneDef = { label: "Somewhere", backdrop: "#DDD8CF", floor: "#A7A093", outdoors: false, props: [] };

export function sceneFor(key: string | null | undefined): SceneDef {
  return (key && SCENES[key as SceneKey]) || FALLBACK;
}

export function poseFor(activityType: string | null | undefined): Pose {
  switch (activityType) {
    case "sleep":
      return "sleeping";
    case "eat":
    case "work":
    case "study":
    case "rest":
      return "sitting";
    case "commute":
    case "shopping":
      return "walking";
    case "exercise":
      return "exercising";
    default:
      return "standing";
  }
}

export interface DayTint {
  color: string;
  opacity: number;
  label: string;
  /** Shown in the sky of outdoor scenes. */
  sky: string;
}

/** Colour wash for the time of day, from the minute within the game day. */
export function tintFor(minuteOfDay: number): DayTint {
  const hour = minuteOfDay / 60;
  if (hour < 5 || hour >= 21.5) return { color: "#0D1440", opacity: 0.5, label: "Night", sky: "🌙" };
  if (hour < 7) return { color: "#F29E6B", opacity: 0.22, label: "Dawn", sky: "🌅" };
  if (hour < 17.5) return { color: "#FFFFFF", opacity: 0, label: "Day", sky: "☀️" };
  if (hour < 19.5) return { color: "#F0803C", opacity: 0.22, label: "Dusk", sky: "🌇" };
  return { color: "#1E2A6B", opacity: 0.32, label: "Evening", sky: "🌙" };
}

export const ACTIVITY_ICON: Record<string, string> = {
  sleep: "😴",
  eat: "🍽️",
  work: "💼",
  commute: "🚋",
  exercise: "🏃",
  socialize: "💬",
  leisure: "🎮",
  hygiene: "🚿",
  chores: "🧹",
  shopping: "🛒",
  study: "📖",
  rest: "🛋️",
};

export const ACTIVITY_LABEL: Record<string, string> = {
  sleep: "Sleeping",
  eat: "Eating",
  work: "Working",
  commute: "Commuting",
  exercise: "Working out",
  socialize: "With friends",
  leisure: "Relaxing",
  hygiene: "Getting ready",
  chores: "Doing chores",
  shopping: "Shopping",
  study: "Studying",
  rest: "Resting",
};
