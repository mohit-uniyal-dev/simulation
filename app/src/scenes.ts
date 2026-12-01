import { SCENE_KEYS, packFor } from "@sim/shared";
import type { IconName } from "./art/Icons";

export type SceneKey = (typeof SCENE_KEYS)[number];
export type Pose = "standing" | "sitting" | "working" | "eating" | "sleeping" | "walking" | "exercising";
export type Ambient = "dust" | "steam" | "leaves" | "notes" | "bubbles";

/** Something standing on the floor. `x` is its centre as a % of the stage width, `size` its width as a % of it. */
export interface FloorProp {
  name: string;
  x: number;
  size: number;
  /** How far back it stands, in % of the floor depth (0 = front edge, 100 = against the wall). */
  depth?: number;
}

/** Something hanging on the wall or in the sky. `y` is its top as a % of the stage height. */
export interface WallProp {
  name: string;
  x: number;
  y: number;
  size: number;
}

export interface SceneDef {
  label: string;
  /** Wall colours, top to bottom. Ignored outdoors, where the sky is the backdrop. */
  wall: [string, string];
  floor: [string, string];
  outdoors: boolean;
  /** Outdoors: draw a row of distant buildings on the horizon. */
  skyline?: boolean;
  props: FloorProp[];
  wallProps?: WallProp[];
  /** Indoors: a window onto the sky. Centre x and top, as % of the stage. Keep it on the left. */
  window?: { x: number; y: number };
  /** A light that glows after dark: x and depth like a floor prop, height in avatar-heights above the floor. */
  lamp?: { x: number; depth: number; height: number };
  ambient?: { kind: Ambient; x?: number };
  /** Where the character lies down, if this scene has a bed: the bed's index in `props`. */
  bed?: number;
}

/**
 * Scenes are composed from a backdrop, a floor, vector props (art/SceneProps) and living
 * details. Locale packs can swap a scene for a variant below without changing its key.
 */
const SCENES: Record<string, SceneDef> = {
  home_bedroom_sleep: {
    label: "Bedroom",
    wall: ["#CFC8EA", "#B8AEDD"],
    floor: ["#9483BC", "#7C6BA6"],
    outdoors: false,
    props: [
      { name: "bed", x: 62, size: 52, depth: 40 },
      { name: "floorLamp", x: 91, size: 20, depth: 70 },
      { name: "plant", x: 9, size: 18, depth: 60 },
    ],
    wallProps: [{ name: "frame", x: 70, y: 22, size: 15 }],
    window: { x: 22, y: 17 },
    lamp: { x: 91, depth: 70, height: 0.8 },
    ambient: { kind: "dust" },
    bed: 0,
  },
  home_kitchen_eat: {
    label: "Kitchen",
    wall: ["#F7E7C4", "#F0D9A8"],
    floor: ["#D9A865", "#C4904E"],
    outdoors: false,
    props: [
      { name: "stove", x: 15, size: 30, depth: 85 },
      { name: "fridge", x: 88, size: 30, depth: 85 },
      { name: "diningTable", x: 66, size: 40, depth: 25 },
    ],
    wallProps: [{ name: "wallClock", x: 72, y: 20, size: 10 }],
    window: { x: 46, y: 16 },
    lamp: { x: 50, depth: 100, height: 2.4 },
    ambient: { kind: "steam", x: 15 },
  },
  home_living_leisure: {
    label: "Living room",
    wall: ["#F4DCC9", "#EBC9B0"],
    floor: ["#B98566", "#A26F52"],
    outdoors: false,
    props: [
      { name: "sofa", x: 66, size: 50, depth: 55 },
      { name: "tv", x: 13, size: 28, depth: 70 },
      { name: "floorLamp", x: 93, size: 20, depth: 70 },
    ],
    wallProps: [{ name: "frame", x: 66, y: 20, size: 16 }],
    window: { x: 24, y: 16 },
    lamp: { x: 93, depth: 70, height: 0.8 },
    ambient: { kind: "dust" },
  },
  home_bathroom_hygiene: {
    label: "Bathroom",
    wall: ["#D3ECF1", "#BCE0E8"],
    floor: ["#84BAC6", "#6DA5B2"],
    outdoors: false,
    props: [
      { name: "shower", x: 16, size: 34, depth: 85 },
      { name: "basket", x: 89, size: 18, depth: 50 },
    ],
    wallProps: [{ name: "mirror", x: 72, y: 20, size: 24 }],
    lamp: { x: 72, depth: 100, height: 2.2 },
    ambient: { kind: "bubbles" },
  },
  home_chores: {
    label: "At home",
    wall: ["#EAE5D6", "#DDD6C2"],
    floor: ["#AFA588", "#978D70"],
    outdoors: false,
    props: [
      { name: "sofa", x: 68, size: 44, depth: 70 },
      { name: "basket", x: 13, size: 22, depth: 30 },
      { name: "broom", x: 91, size: 24, depth: 55 },
    ],
    window: { x: 24, y: 16 },
    lamp: { x: 50, depth: 100, height: 2.4 },
    ambient: { kind: "dust" },
  },
  office_desk_work: {
    label: "At work",
    wall: ["#DAE4F1", "#C9D6E8"],
    floor: ["#8F9FB7", "#7A8BA5"],
    outdoors: false,
    props: [
      { name: "desk", x: 68, size: 48, depth: 40 },
      { name: "cabinet", x: 11, size: 24, depth: 80 },
      { name: "plant", x: 93, size: 16, depth: 75 },
    ],
    wallProps: [{ name: "wallClock", x: 86, y: 18, size: 10 }],
    window: { x: 26, y: 16 },
    lamp: { x: 68, depth: 40, height: 0.9 },
    ambient: { kind: "dust" },
  },
  commute_transit: {
    label: "On the way",
    wall: ["#BFE0F2", "#BFE0F2"],
    floor: ["#8A93A0", "#737C8A"],
    outdoors: true,
    skyline: true,
    props: [
      { name: "tram", x: 64, size: 62, depth: 75 },
      { name: "busStop", x: 13, size: 28, depth: 60 },
      { name: "streetLamp", x: 93, size: 26, depth: 45 },
    ],
    lamp: { x: 96, depth: 45, height: 1.5 },
  },
  gym_workout: {
    label: "Gym",
    wall: ["#F4D5CB", "#EBC2B5"],
    floor: ["#686472", "#55515F"],
    outdoors: false,
    props: [
      { name: "weights", x: 14, size: 30, depth: 80 },
      { name: "gymBench", x: 74, size: 38, depth: 35 },
    ],
    wallProps: [{ name: "mirror", x: 56, y: 18, size: 22 }],
    lamp: { x: 50, depth: 100, height: 2.4 },
  },
  cafe_social: {
    label: "Cafe",
    wall: ["#EFDBC2", "#E4C9A8"],
    floor: ["#A27250", "#8B5E40"],
    outdoors: false,
    props: [
      { name: "cafeCounter", x: 72, size: 50, depth: 60 },
      { name: "plant", x: 8, size: 18, depth: 50 },
    ],
    wallProps: [{ name: "frame", x: 80, y: 20, size: 14 }],
    window: { x: 24, y: 16 },
    lamp: { x: 60, depth: 100, height: 2.3 },
    ambient: { kind: "steam", x: 74 },
  },
  bar_social: {
    label: "Bar",
    wall: ["#5C4875", "#463560"],
    floor: ["#342842", "#281E34"],
    outdoors: false,
    props: [
      { name: "barCounter", x: 70, size: 52, depth: 60 },
      { name: "plant", x: 9, size: 18, depth: 50 },
    ],
    wallProps: [{ name: "stringLights", x: 50, y: 10, size: 90 }],
    lamp: { x: 30, depth: 100, height: 2.3 },
    ambient: { kind: "notes" },
  },
  park_walk: {
    label: "Park",
    wall: ["#BFE5F5", "#BFE5F5"],
    floor: ["#86C481", "#6BAE67"],
    outdoors: true,
    props: [
      { name: "tree", x: 12, size: 44, depth: 80 },
      { name: "tree", x: 92, size: 32, depth: 95 },
      { name: "parkBench", x: 70, size: 34, depth: 45 },
    ],
    ambient: { kind: "leaves" },
  },
  restaurant_eat: {
    label: "Restaurant",
    wall: ["#F3D0BE", "#E8BBA6"],
    floor: ["#A6584E", "#8F473E"],
    outdoors: false,
    props: [
      { name: "diningTable", x: 68, size: 42, depth: 30 },
      { name: "plant", x: 8, size: 18, depth: 55 },
      { name: "floorLamp", x: 93, size: 20, depth: 70 },
    ],
    wallProps: [{ name: "frame", x: 74, y: 20, size: 15 }],
    window: { x: 26, y: 16 },
    lamp: { x: 93, depth: 70, height: 0.8 },
    ambient: { kind: "steam", x: 62 },
  },
  shop_groceries: {
    label: "Shop",
    wall: ["#E2F0D6", "#D2E5C2"],
    floor: ["#A3B98F", "#8DA579"],
    outdoors: false,
    props: [
      { name: "shopShelf", x: 14, size: 34, depth: 85 },
      { name: "shopShelf", x: 88, size: 34, depth: 85 },
      { name: "cart", x: 68, size: 28, depth: 20 },
    ],
    lamp: { x: 50, depth: 100, height: 2.4 },
    ambient: { kind: "dust" },
  },
  library_study: {
    label: "Library",
    wall: ["#E8DBC5", "#DBCAAE"],
    floor: ["#836347", "#6E5139"],
    outdoors: false,
    props: [
      { name: "bookshelf", x: 12, size: 34, depth: 85 },
      { name: "bookshelf", x: 90, size: 30, depth: 85 },
      { name: "readingTable", x: 66, size: 40, depth: 30 },
    ],
    window: { x: 50, y: 15 },
    lamp: { x: 72, depth: 30, height: 0.9 },
    ambient: { kind: "dust" },
  },

  // ----- Break rooms, chosen from the caption (see sceneFor) -----
  staff_room: {
    label: "Staff room",
    wall: ["#EFE6D2", "#E3D7BC"],
    floor: ["#A98C68", "#927654"],
    outdoors: false,
    props: [
      { name: "diningTable", x: 68, size: 44, depth: 30 },
      { name: "cabinet", x: 10, size: 22, depth: 82 },
      { name: "plant", x: 93, size: 16, depth: 70 },
    ],
    wallProps: [
      { name: "noticeBoard", x: 70, y: 21, size: 26 },
      { name: "wallClock", x: 44, y: 22, size: 10 },
    ],
    window: { x: 20, y: 16 },
    lamp: { x: 50, depth: 100, height: 2.4 },
    ambient: { kind: "steam", x: 66 },
  },
  canteen: {
    label: "Canteen",
    wall: ["#F3E4C4", "#EAD5A8"],
    floor: ["#B58C62", "#9E764D"],
    outdoors: false,
    props: [
      { name: "cafeCounter", x: 15, size: 36, depth: 85 },
      { name: "diningTable", x: 68, size: 44, depth: 30 },
    ],
    wallProps: [{ name: "wallClock", x: 76, y: 20, size: 10 }],
    window: { x: 46, y: 16 },
    lamp: { x: 50, depth: 100, height: 2.4 },
    ambient: { kind: "steam", x: 66 },
  },

  // ----- Workplaces by starter profession (chosen by PROFESSION_SCENES below) -----
  work_classroom: {
    label: "Classroom",
    wall: ["#F1E7CF", "#E6D8B6"],
    floor: ["#B58E63", "#9E7850"],
    outdoors: false,
    props: [
      { name: "blackboard", x: 66, size: 58, depth: 96 },
      { name: "schoolDesk", x: 14, size: 26, depth: 34 },
      { name: "schoolDesk", x: 88, size: 26, depth: 16 },
    ],
    wallProps: [{ name: "wallClock", x: 20, y: 34, size: 10 }],
    window: { x: 22, y: 15 },
    lamp: { x: 50, depth: 100, height: 2.4 },
    ambient: { kind: "dust" },
  },
  work_hospital: {
    label: "Hospital ward",
    wall: ["#E2F1EE", "#CFE6E1"],
    floor: ["#9DBFC0", "#86AAAC"],
    outdoors: false,
    props: [
      { name: "hospitalBed", x: 68, size: 54, depth: 52 },
      { name: "ivStand", x: 93, size: 26, depth: 62 },
      { name: "cabinet", x: 10, size: 22, depth: 82 },
    ],
    wallProps: [{ name: "wallClock", x: 80, y: 18, size: 10 }],
    window: { x: 26, y: 16 },
    lamp: { x: 50, depth: 100, height: 2.4 },
  },
  work_lab: {
    label: "Research lab",
    wall: ["#E1E8F4", "#CDD8EA"],
    floor: ["#8C99B4", "#7786A2"],
    outdoors: false,
    props: [
      { name: "labBench", x: 68, size: 54, depth: 46 },
      { name: "cabinet", x: 10, size: 22, depth: 82 },
      { name: "bookshelf", x: 93, size: 22, depth: 90 },
    ],
    wallProps: [{ name: "wallClock", x: 62, y: 19, size: 10 }],
    window: { x: 26, y: 16 },
    lamp: { x: 68, depth: 46, height: 1 },
    ambient: { kind: "bubbles" },
  },
  work_site: {
    label: "Construction site",
    wall: ["#BFE0F2", "#BFE0F2"],
    floor: ["#B7A082", "#9F886B"],
    outdoors: true,
    skyline: true,
    props: [
      { name: "scaffold", x: 70, size: 64, depth: 92 },
      { name: "mixer", x: 13, size: 30, depth: 55 },
      { name: "cone", x: 90, size: 14, depth: 12 },
      { name: "cone", x: 58, size: 12, depth: 4 },
    ],
    ambient: { kind: "dust" },
  },

  // ----- India variants (chosen by the locale pack's scene dressing) -----
  india_street: {
    label: "On the way",
    wall: ["#BFE0F2", "#BFE0F2"],
    floor: ["#958D80", "#7E766A"],
    outdoors: true,
    skyline: true,
    props: [
      { name: "metro", x: 60, size: 66, depth: 100 },
      { name: "auto", x: 80, size: 34, depth: 45 },
      { name: "scooter", x: 12, size: 22, depth: 30 },
      { name: "streetLamp", x: 96, size: 24, depth: 70 },
    ],
    lamp: { x: 99, depth: 70, height: 1.5 },
  },
  chai_stall: {
    label: "Chai stall",
    wall: ["#BFE0F2", "#BFE0F2"],
    floor: ["#B29A7C", "#9A8266"],
    outdoors: true,
    skyline: true,
    props: [
      { name: "chaiStall", x: 70, size: 54, depth: 65 },
      { name: "parkBench", x: 13, size: 26, depth: 40 },
      { name: "tree", x: 4, size: 30, depth: 95 },
    ],
    lamp: { x: 70, depth: 65, height: 1.1 },
    ambient: { kind: "steam", x: 62 },
  },
  darshini: {
    label: "Darshini",
    wall: ["#F8E6C6", "#F0D5A6"],
    floor: ["#B9825A", "#A16C46"],
    outdoors: false,
    props: [
      { name: "cafeCounter", x: 15, size: 36, depth: 85 },
      { name: "diningTable", x: 68, size: 42, depth: 30 },
      { name: "tiffin", x: 92, size: 14, depth: 40 },
    ],
    wallProps: [{ name: "frame", x: 76, y: 20, size: 15 }],
    window: { x: 46, y: 16 },
    lamp: { x: 50, depth: 100, height: 2.4 },
    ambient: { kind: "steam", x: 62 },
  },
  india_kitchen: {
    label: "Kitchen",
    wall: ["#F7E7C4", "#F0D9A8"],
    floor: ["#D9A865", "#C4904E"],
    outdoors: false,
    props: [
      { name: "stove", x: 15, size: 30, depth: 85 },
      { name: "fridge", x: 88, size: 30, depth: 85 },
      { name: "diningTable", x: 66, size: 40, depth: 25 },
      { name: "tiffin", x: 91, size: 13, depth: 20 },
    ],
    wallProps: [{ name: "wallClock", x: 72, y: 20, size: 10 }],
    window: { x: 46, y: 16 },
    lamp: { x: 50, depth: 100, height: 2.4 },
    ambient: { kind: "steam", x: 15 },
  },
  kirana: {
    label: "Kirana",
    wall: ["#F2E7CF", "#E6D6B4"],
    floor: ["#B39B78", "#9B8361"],
    outdoors: false,
    props: [
      { name: "shopShelf", x: 14, size: 34, depth: 85 },
      { name: "shopShelf", x: 88, size: 34, depth: 85 },
      { name: "basket", x: 68, size: 22, depth: 20 },
    ],
    lamp: { x: 50, depth: 100, height: 2.4 },
    ambient: { kind: "dust" },
  },
  rooftop: {
    label: "Rooftop",
    wall: ["#BFE0F2", "#BFE0F2"],
    floor: ["#A9917A", "#917A64"],
    outdoors: true,
    skyline: true,
    props: [
      { name: "parkBench", x: 70, size: 34, depth: 45 },
      { name: "plant", x: 9, size: 18, depth: 55 },
      { name: "plant", x: 93, size: 16, depth: 70 },
    ],
    wallProps: [{ name: "stringLights", x: 50, y: 30, size: 96 }],
    lamp: { x: 50, depth: 100, height: 1.6 },
    ambient: { kind: "notes" },
  },
  india_park: {
    label: "Park",
    wall: ["#BFE5F5", "#BFE5F5"],
    floor: ["#8DBE7C", "#74A865"],
    outdoors: true,
    props: [
      { name: "tree", x: 12, size: 44, depth: 80 },
      { name: "tree", x: 92, size: 32, depth: 95 },
      { name: "parkBench", x: 70, size: 34, depth: 45 },
    ],
    ambient: { kind: "leaves" },
  },
};

const FALLBACK: SceneDef = { label: "Somewhere", wall: ["#DDD8CF", "#CFC9BE"], floor: ["#A7A093", "#918A7D"], outdoors: false, props: [] };

/** Where each starter profession works: the art and label that replace a generic scene key. */
const PROFESSION_SCENES: Record<string, Record<string, { label?: string; variant?: string }>> = {
  student: { library_study: { label: "Campus library" } },
  teacher: { office_desk_work: { label: "Classroom", variant: "work_classroom" } },
  doctor: { office_desk_work: { label: "Hospital ward", variant: "work_hospital" } },
  scientist: { office_desk_work: { label: "Research lab", variant: "work_lab" } },
  construction: { office_desk_work: { label: "Construction site", variant: "work_site" } },
  designer: { office_desk_work: { label: "Design studio" } },
};

/** How someone gets around, read from the caption, so the street shows what the words say. */
const VEHICLES: [RegExp, string][] = [
  [/\bauto\b|rickshaw/, "auto"],
  [/\bcar\b|\bdrive\b|driving|\bcab\b|taxi/, "car"],
  [/scoot|\bbike\b|pillion/, "scooter"],
  [/metro|\btrain\b|\blocal\b/, "metro"],
  [/\bbus\b|tram/, "bus"],
  [/\bwalk|on foot/, "walk"],
];

const STREET: Record<string, FloorProp[]> = {
  auto: [
    { name: "auto", x: 72, size: 46, depth: 48 },
    { name: "streetLamp", x: 96, size: 24, depth: 78 },
    { name: "tree", x: 5, size: 30, depth: 96 },
  ],
  car: [
    { name: "car", x: 71, size: 54, depth: 46 },
    { name: "streetLamp", x: 96, size: 24, depth: 78 },
    { name: "tree", x: 5, size: 30, depth: 96 },
  ],
  scooter: [
    { name: "scooter", x: 74, size: 38, depth: 40 },
    { name: "streetLamp", x: 96, size: 24, depth: 78 },
    { name: "tree", x: 5, size: 30, depth: 96 },
  ],
  metro: [
    { name: "metro", x: 62, size: 72, depth: 100 },
    { name: "streetLamp", x: 6, size: 24, depth: 60 },
  ],
  bus: [
    { name: "tram", x: 64, size: 62, depth: 75 },
    { name: "busStop", x: 13, size: 28, depth: 60 },
  ],
  walk: [
    { name: "tree", x: 10, size: 40, depth: 90 },
    { name: "parkBench", x: 76, size: 30, depth: 60 },
    { name: "streetLamp", x: 96, size: 24, depth: 78 },
  ],
};

/** The art that fits what the caption says, where the scene key alone is too broad. */
function sceneFromCaption(key: string, base: SceneDef, hint: string): SceneDef | null {
  const text = hint.toLowerCase();
  if (key === "cafe_social" || key === "restaurant_eat") {
    if (/staff.?room|break.?room/.test(text)) return SCENES.staff_room!;
    if (/canteen|\bmess\b|cafeteria/.test(text)) return SCENES.canteen!;
  }
  if (key === "commute_transit") {
    // Whichever way of travelling the caption mentions first.
    let first: { at: number; vehicle: string } | null = null;
    for (const [pattern, vehicle] of VEHICLES) {
      const at = text.search(pattern);
      if (at !== -1 && (!first || at < first.at)) first = { at, vehicle };
    }
    if (first) return { ...base, props: STREET[first.vehicle]! };
  }
  return null;
}

/** The scene to draw for a key, dressed for the character's work and country, and for what the caption says. */
export function sceneFor(key: string | null | undefined, locale?: string | null, profession?: string | null, hint?: string | null): SceneDef {
  if (!key) return FALLBACK;
  if (hint) {
    const localBase = SCENES[packFor(locale).sceneDressing[key]?.variant ?? ""] ?? SCENES[key] ?? FALLBACK;
    const fromCaption = sceneFromCaption(key, localBase, hint);
    if (fromCaption) return fromCaption;
  }
  const dressing = (profession && PROFESSION_SCENES[profession]?.[key]) || packFor(locale).sceneDressing[key];
  const scene = (dressing?.variant && SCENES[dressing.variant]) || SCENES[key] || FALLBACK;
  return dressing?.label ? { ...scene, label: dressing.label } : scene;
}

export const ALL_SCENES = SCENES;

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

export const ACTIVITY_ICON: Record<string, IconName> = {
  sleep: "bed",
  eat: "plate",
  work: "briefcase",
  commute: "transit",
  exercise: "dumbbell",
  socialize: "chat",
  leisure: "sofa",
  hygiene: "drop",
  chores: "broom",
  shopping: "bag",
  study: "book",
  rest: "sofa",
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
