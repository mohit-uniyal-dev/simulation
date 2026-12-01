import { SCENE_KEYS } from "@sim/shared";

export type SceneKey = (typeof SCENE_KEYS)[number];
export type Pose = "standing" | "sitting" | "working" | "eating" | "sleeping" | "walking" | "exercising";
export type Ambient = "dust" | "steam" | "leaves" | "notes" | "bubbles";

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
  /** Indoor scenes: a window onto the sky. Position is a percentage of the card (centre x, top). */
  window?: { left: number; top: number }; // keep to the left: the thought bubble uses the right
  /** A light that glows after dark. Positioned like a prop. */
  lamp?: { left: number; bottom: number };
  /** Drifting particles, and for steam the horizontal position they rise from. */
  ambient?: { kind: Ambient; left?: number };
}

/**
 * Placeholder art: each scene is composed from a backdrop, a floor, a few props,
 * and optional living details (a window onto the sky, a night light, ambient particles).
 * Outdoor scenes use the full time-of-day sky as their backdrop.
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
      { emoji: "🕯️", left: 84, bottom: 6, size: 26 },
    ],
    window: { left: 14, top: 26 },
    lamp: { left: 84, bottom: 14 },
    ambient: { kind: "dust" },
  },
  home_kitchen_eat: {
    label: "Kitchen",
    backdrop: "#F6E3B4",
    floor: "#D9A65B",
    outdoors: false,
    props: [
      { emoji: "🍳", left: 16, bottom: 30, size: 34 },
      { emoji: "🍽️", left: 66, bottom: 2, size: 40 },
    ],
    window: { left: 14, top: 14 },
    lamp: { left: 50, bottom: 92 },
    ambient: { kind: "steam", left: 16 },
  },
  home_living_leisure: {
    label: "Living room",
    backdrop: "#F3D9C4",
    floor: "#B98466",
    outdoors: false,
    props: [
      { emoji: "🛋️", left: 54, bottom: 0, size: 84 },
      { emoji: "📺", left: 12, bottom: 20, size: 44 },
      { emoji: "🕯️", left: 90, bottom: 4, size: 24 },
    ],
    window: { left: 14, top: 18 },
    lamp: { left: 90, bottom: 12 },
    ambient: { kind: "dust" },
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
    lamp: { left: 78, bottom: 78 },
    ambient: { kind: "bubbles" },
  },
  home_chores: {
    label: "At home",
    backdrop: "#E7E2D2",
    floor: "#A99F82",
    outdoors: false,
    props: [
      { emoji: "🧺", left: 18, bottom: 0, size: 48 },
      { emoji: "🧹", left: 80, bottom: 2, size: 52 },
    ],
    window: { left: 14, top: 18 },
    lamp: { left: 30, bottom: 92 },
    ambient: { kind: "dust" },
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
    window: { left: 14, top: 18 },
    lamp: { left: 60, bottom: 30 },
    ambient: { kind: "dust" },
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
    lamp: { left: 62, bottom: 36 },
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
    lamp: { left: 50, bottom: 94 },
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
    ],
    window: { left: 14, top: 18 },
    lamp: { left: 84, bottom: 80 },
    ambient: { kind: "steam", left: 62 },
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
    lamp: { left: 82, bottom: 62 },
    ambient: { kind: "notes" },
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
    ambient: { kind: "leaves" },
  },
  restaurant_eat: {
    label: "Restaurant",
    backdrop: "#F1C9B5",
    floor: "#9E4F45",
    outdoors: false,
    props: [
      { emoji: "🍝", left: 64, bottom: 10, size: 38 },
      { emoji: "🕯️", left: 78, bottom: 12, size: 24 },
    ],
    window: { left: 16, top: 20 },
    lamp: { left: 78, bottom: 20 },
    ambient: { kind: "steam", left: 64 },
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
    lamp: { left: 50, bottom: 94 },
    ambient: { kind: "dust" },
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
    window: { left: 14, top: 14 },
    lamp: { left: 84, bottom: 54 },
    ambient: { kind: "dust" },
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
      return "eating";
    case "work":
    case "study":
      return "working";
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
