import { presentationForName, type Avatar, type Presentation, type Traits } from "@sim/shared";

/** The five 1-5 personality scales shown in onboarding. Value, interest and background lists come from the locale pack. */
export const SCALES: { key: keyof Pick<Traits, "temperament" | "ambition" | "sociability" | "riskTolerance" | "healthHabits">; title: string; low: string; high: string }[] = [
  { key: "temperament", title: "Temperament", low: "Calm", high: "Fiery" },
  { key: "ambition", title: "Ambition", low: "Content", high: "Driven" },
  { key: "sociability", title: "Sociability", low: "Private", high: "Outgoing" },
  { key: "riskTolerance", title: "Risk", low: "Careful", high: "Daring" },
  { key: "healthHabits", title: "Health habits", low: "Careless", high: "Disciplined" },
];

export const MAX_VALUES = 3;
export const MAX_INTERESTS = 4;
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

export const HAIR_STYLES = ["short", "bob", "long", "ponytail", "bun", "wavy", "bald"] as const;

export const FACIAL_HAIR = ["none", "stubble", "moustache", "beard"] as const;

/** The hair a new character starts with for each look, before the player changes it. */
export const DEFAULT_HAIR: Record<Presentation, string> = { female: "long", male: "short", nonbinary: "wavy" };

export const OUTFIT: Record<string, { top: string; bottom: string; trim: string }> = {
  casual: { top: "#4F8FD9", bottom: "#39445C", trim: "#3B74B8" },
  smart: { top: "#F2EFE9", bottom: "#2C2C36", trim: "#C9C4BA" },
  sporty: { top: "#E2574C", bottom: "#2B2A33", trim: "#B8433A" },
  cozy: { top: "#C9A26B", bottom: "#6B5B4B", trim: "#A98450" },
  kurta: { top: "#E8A03C", bottom: "#F2EFE9", trim: "#C27F22" },
  festive: { top: "#B8336A", bottom: "#3A2A4A", trim: "#F0C24B" },
};

export const BODY: Record<string, number> = { slim: 0.88, average: 1, broad: 1.14 };

export const ACCESSORIES = ["none", "glasses", "hat", "scarf"] as const;

export const DEFAULT_AVATAR: Avatar = {
  body: "average",
  skin: "tan",
  hair: "long",
  hairColor: "black",
  outfit: "casual",
  accessory: null,
  facialHair: null,
};

const hash = (text: string) => {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
};

/** A stable look for someone in the story, derived from their name, so no per-person art is needed. */
export function avatarForPerson(name: string, role: string): Avatar {
  const h = hash(name);
  const skins = Object.keys(SKIN);
  const look = presentationForName(name);
  const older = role === "family" || /^(maa|amma|appa|papa|mummy|elena)\b/i.test(name);
  const hair = { female: ["long", "ponytail", "bun", "bob"], male: ["short", "short", "short", "bald"], nonbinary: ["wavy", "wavy", "bob", "short"] }[look];
  const outfits = { female: ["kurta", "festive", "smart", "casual"], male: ["smart", "casual", "cozy", "sporty"], nonbinary: ["cozy", "casual", "sporty", "smart"] }[look];
  return {
    body: look === "male" ? ["average", "broad", "broad"][h % 3]! : ["slim", "average", "average"][h % 3]!,
    skin: skins[(h >>> 3) % skins.length]!,
    hair: older && look === "female" ? "bun" : hair[(h >>> 6) % hair.length]!,
    hairColor: older ? "grey" : ["black", "brown", "black", "auburn"][(h >>> 9) % 4]!,
    outfit: outfits[(h >>> 12) % outfits.length]!,
    accessory: (h >>> 15) % 4 === 0 ? "glasses" : null,
    facialHair: look === "male" ? [null, "stubble", "moustache", "beard"][(h >>> 18) % 4]! : null,
  };
}
