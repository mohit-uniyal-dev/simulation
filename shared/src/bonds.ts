/**
 * Bonds: how close the character is to each person in their life, told as five tiers
 * rather than a number. A bond moves through crossroads, life events and time. Nothing
 * the player can tap repeatedly moves it.
 */

/**
 * Stories describe a relationship on a -100..100 scale. It is stored at a quarter of that,
 * so a typical crossroads (a change of 3 to 10) moves a bond a tier in two or three choices.
 */
export const BOND_SCALE = 0.25;
export const seedBond = (storyAffinity: number) => Math.round(storyAffinity * BOND_SCALE);

export const BOND_TIERS = [
  { id: "estranged", label: "Estranged", min: -Infinity },
  { id: "tense", label: "Tense", min: -14 },
  { id: "acquaintance", label: "Acquaintance", min: -3 },
  { id: "close_friend", label: "Close Friend", min: 8 },
  { id: "confidant", label: "Confidant", min: 20 },
] as const;

export type BondTierId = (typeof BOND_TIERS)[number]["id"];
export const BOND_TIER_IDS = BOND_TIERS.map((t) => t.id) as [BondTierId, ...BondTierId[]];
export const CONFIDANT = BOND_TIERS.length - 1;

/** 0 (Estranged) to 4 (Confidant). */
export function bondTierIndex(affinity: number): number {
  let index = 0;
  for (let i = 0; i < BOND_TIERS.length; i++) if (affinity >= BOND_TIERS[i]!.min) index = i;
  return index;
}

export const bondTier = (affinity: number) => BOND_TIERS[bondTierIndex(affinity)]!;

const firstName = (name: string) => name.split(" ")[0]!;

/** One line on how things stand, for the People tab. */
export function bondStatus(affinity: number, personName: string, selfName: string): string {
  const who = firstName(personName);
  return {
    estranged: `${who} and ${selfName} are barely speaking.`,
    tense: `Things have been frosty with ${who} lately.`,
    acquaintance: `Friendly enough with ${who}. Not close yet.`,
    close_friend: `${who} trusts ${selfName} with plans now.`,
    confidant: `${who} is who ${selfName} calls first, with good news or bad.`,
  }[bondTier(affinity).id];
}

/** The diary line for a bond that has crossed into a new tier, or null if it has not. */
export function bondMilestone(before: number, after: number, personName: string, selfName: string): { title: string; narrative: string; up: boolean; tier: string } | null {
  const from = bondTierIndex(before);
  const to = bondTierIndex(after);
  if (from === to) return null;
  const who = firstName(personName);
  const up = to > from;
  const tier = BOND_TIERS[to]!;
  const title = {
    estranged: `${who} and ${selfName} are Estranged`,
    tense: `Things have turned Tense with ${who}`,
    acquaintance: up ? `Things have thawed with ${who}` : `${who} has drifted to an Acquaintance`,
    close_friend: up ? `${who} has become a Close Friend` : `${who} is a Close Friend, no longer a Confidant`,
    confidant: `${who} is a Confidant now`,
  }[tier.id];
  return { title, narrative: bondStatus(after, personName, selfName), up, tier: tier.label };
}

/** "Colleague · Kaveri Design Studio", "Family", "Friend". People with no set role are described by their summary. */
export function bondRoleLabel(role: string, employer: string, summary: string): string {
  const firstSentence = summary.split(/(?<=[.!?])\s/)[0]?.replace(/[.!?]$/, "") ?? "";
  switch (role) {
    case "family":
      return "Family";
    case "partner":
      return "Partner";
    case "friend":
      return "Friend";
    case "colleague":
      return employer ? `Colleague · ${employer}` : "Colleague";
    case "rival":
      return employer ? `Rival · ${employer}` : "Rival";
    default:
      return firstSentence || "In their life";
  }
}
