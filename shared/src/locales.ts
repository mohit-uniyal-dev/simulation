/**
 * Locale packs: everything that makes a life feel like it is lived in a particular country.
 * The client and the server read the same registry. Story text for the keyless provider
 * lives on the server (server/src/llm/packs); this file holds the data both sides need.
 */

export interface LocalePack {
  code: string;
  country: string;
  /** `unit` is the everyday word for one of them, for thoughts ("counting every rupee"). */
  currency: { code: string; symbol: string; numberLocale: string; unit: string };
  /** Below this balance money is tight: the HUD warns and the character starts counting. */
  lowCash: number;
  /** Multiplier for the engine's money amounts and for generic money consequences. */
  moneyScale: number;
  cities: string[];
  onboarding: {
    values: string[];
    interests: string[];
    backgrounds: string[];
    nameSuggestions: string[];
  };
  /** Per sceneKey: a different label and art variant for this country. */
  sceneDressing: Record<string, { label?: string; variant?: string }>;
  /** Told to the model so a real LLM writes a life that belongs in this country. */
  promptHook: string;
}

export const DEFAULT_LOCALE = "IN";
export const FALLBACK_LOCALE = "GLOBAL";

const GLOBAL: LocalePack = {
  code: "GLOBAL",
  country: "Global",
  currency: { code: "USD", symbol: "$", numberLocale: "en-US", unit: "dollar" },
  lowCash: 150,
  moneyScale: 1,
  cities: ["Harbour City"],
  onboarding: {
    values: ["Family", "Freedom", "Success", "Loyalty", "Creativity", "Security", "Adventure", "Kindness"],
    interests: ["Cooking", "Climbing", "Music", "Reading", "Gaming", "Running", "Painting", "Travel", "Gardening", "Film"],
    backgrounds: [
      "Grew up in a small coastal town and moved to the city for work.",
      "Raised in a busy city flat by a single parent.",
      "Comes from a big, loud family that runs a restaurant.",
      "Grew up moving every few years and never quite settled.",
      "Left a quiet farming village to see what else was out there.",
    ],
    nameSuggestions: ["Maya", "Noor", "Leo", "Ana"],
  },
  sceneDressing: {},
  promptHook:
    "The setting is a generic contemporary harbour city with no specific country. Use neutral, international names and plain currency amounts.",
};

const INDIA: LocalePack = {
  code: "IN",
  country: "India",
  currency: { code: "INR", symbol: "₹", numberLocale: "en-IN", unit: "rupee" },
  lowCash: 1500,
  moneyScale: 25,
  cities: ["Bengaluru", "Pune", "Mumbai"],
  onboarding: {
    values: ["Family", "Independence", "Success", "Loyalty", "Creativity", "Security", "Adventure", "Respect"],
    interests: ["Cooking", "Cricket", "Music", "Reading", "Gaming", "Running", "Sketching", "Travel", "Trekking", "Films"],
    backgrounds: [
      "Grew up in a small town in Kerala and moved to the city for a first job.",
      "Raised in a joint family in Lucknow where everyone has an opinion.",
      "Comes from a family that runs a sweet shop in Indore.",
      "An army kid who changed schools every two years and never quite settled.",
      "Left a quiet hill town in Himachal to see what else was out there.",
    ],
    nameSuggestions: ["Ananya", "Rohan", "Meera", "Kabir"],
  },
  sceneDressing: {
    commute_transit: { label: "On the way", variant: "india_street" },
    cafe_social: { label: "Chai stall", variant: "chai_stall" },
    restaurant_eat: { label: "Darshini", variant: "darshini" },
    home_kitchen_eat: { label: "Kitchen", variant: "india_kitchen" },
    shop_groceries: { label: "Kirana", variant: "kirana" },
    bar_social: { label: "Rooftop", variant: "rooftop" },
    park_walk: { label: "Park", variant: "india_park" },
  },
  promptHook:
    "The character lives in India. Use Indian names, a real Indian city, and amounts in rupees (a starting salary is roughly 40,000 a month). " +
    "Daily life should feel local: commuting by metro, auto-rickshaw or scooty; chai and filter coffee; a tiffin from home or lunch at a darshini; festivals such as Diwali, Holi and Onam; monsoon weather. " +
    "Family is close and has opinions: parents call often, and marriage, moving abroad and money sent home are real topics. " +
    "Dilemmas should come from this world: an onsite posting abroad, a flat deposit, a cousin's investment tip, a family-arranged match, caring for ageing parents.",
};

export const LOCALE_PACKS: Record<string, LocalePack> = { IN: INDIA, GLOBAL };

/** The locales offered in onboarding, in display order. */
export const LOCALE_CHOICES = [INDIA, GLOBAL].map((p) => ({ code: p.code, country: p.country }));

/** The pack for a code, or the Global pack when there is no hand-written one. */
export function packFor(code: string | null | undefined): LocalePack {
  return (code && LOCALE_PACKS[code]) || GLOBAL;
}

export function formatMoney(amount: number, localeCode: string | null | undefined): string {
  const { currency } = packFor(localeCode);
  const rounded = Math.round(amount);
  let digits: string;
  try {
    digits = new Intl.NumberFormat(currency.numberLocale, { maximumFractionDigits: 0 }).format(Math.abs(rounded));
  } catch {
    digits = String(Math.abs(rounded));
  }
  return `${rounded < 0 ? "−" : ""}${currency.symbol}${digits}`;
}

/** What every AI contract is told about where the character lives. */
export function localeContext(code: string | null | undefined, countryName?: string) {
  const known = code ? LOCALE_PACKS[code] : undefined;
  const pack = known ?? GLOBAL;
  const country = known ? pack.country : (countryName ?? code ?? pack.country);
  return {
    code: code ?? pack.code,
    country,
    currency: pack.currency.code,
    promptHook: known
      ? pack.promptHook
      : `The character lives in ${country}. Use names, cities, money, food, transport, festivals and family expectations that are true to everyday life there.`,
  };
}
