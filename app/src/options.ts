import type { Avatar, Traits } from "@sim/shared";

/** The five 1-5 personality scales shown in onboarding. */
export const SCALES: { key: keyof Pick<Traits, "temperament" | "ambition" | "sociability" | "riskTolerance" | "healthHabits">; title: string; low: string; high: string }[] = [
  { key: "temperament", title: "Temperament", low: "Calm", high: "Fiery" },
  { key: "ambition", title: "Ambition", low: "Content", high: "Driven" },
  { key: "sociability", title: "Sociability", low: "Private", high: "Outgoing" },
  { key: "riskTolerance", title: "Risk", low: "Careful", high: "Daring" },
  { key: "healthHabits", title: "Health habits", low: "Careless", high: "Disciplined" },
];

export const VALUES = ["Family", "Freedom", "Success", "Loyalty", "Creativity", "Security", "Adventure", "Kindness"];
export const MAX_VALUES = 3;

export const INTERESTS = ["Cooking", "Climbing", "Music", "Reading", "Gaming", "Running", "Painting", "Travel", "Gardening", "Film"];
export const MAX_INTERESTS = 4;

export const BACKGROUNDS = [
  "Grew up in a small coastal town and moved to the city for work.",
  "Raised in a busy city flat by a single parent.",
  "Comes from a big, loud family that runs a restaurant.",
  "Grew up moving every few years and never quite settled.",
  "Left a quiet farming village to see what else was out there.",
];

export const GENDERS = ["Female", "Male", "Non-binary"];

export const SKIN: Record<string, string> = {
  porcelain: "#F6D7C3",
  beige: "#E8B894",
  tan: "#C98F62",
  brown: "#8F5A3A",
  deep: "#5C3A26",
};

export const HAIR_COLOR: Record<string, string> = {
  black: "#22201F",
  brown: "#5B3A29",
  auburn: "#8E3F26",
  blonde: "#D9B25F",
  grey: "#9A9AA3",
  teal: "#2F8F88",
};

export const HAIR_STYLES = ["short", "bob", "long", "bun", "bald"] as const;

export const OUTFIT: Record<string, { top: string; bottom: string }> = {
  casual: { top: "#4F8FD9", bottom: "#39445C" },
  smart: { top: "#EDEDED", bottom: "#2C2C36" },
  sporty: { top: "#E2574C", bottom: "#2B2A33" },
  cozy: { top: "#C9A26B", bottom: "#6B5B4B" },
};

export const BODY: Record<string, number> = { slim: 0.85, average: 1, broad: 1.18 };

export const ACCESSORIES = ["none", "glasses", "hat", "scarf"] as const;

export const DEFAULT_AVATAR: Avatar = {
  body: "average",
  skin: "tan",
  hair: "bob",
  hairColor: "black",
  outfit: "casual",
  accessory: null,
};
