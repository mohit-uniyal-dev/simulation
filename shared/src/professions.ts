import { RETIREMENT_AGE } from "./constants";
import { formatMoney, packFor } from "./locales";

/**
 * Starter professions: what the character does when their life begins. The choice sets
 * the starting age and bank balance, the workplace and daily routine, the dilemmas that
 * come up, and a small visual cue on the avatar at work.
 */

export const PROFESSIONS = ["student", "teacher", "doctor", "scientist", "construction", "designer"] as const;
export type Profession = (typeof PROFESSIONS)[number];
export const DEFAULT_PROFESSION: Profession = "designer";

/** What the avatar wears or carries during work and study blocks. */
export type WorkGear = "backpack" | "lanyard" | "coat" | "labcoat" | "hardhat" | "headphones";

export interface ProfessionInfo {
  key: Profession;
  label: string;
  /** One line shown on the card. */
  vibe: string;
  startAgeYears: number;
  /** Starting bank balance before the locale's money scale (India multiplies by 25). */
  startingMoney: number;
  /** Monthly pay or allowance before the locale's money scale. */
  monthlyPay: number;
  /** What the monthly money is called: "salary", "allowance" or "fellowship". */
  payLabel: string;
  /** Monthly rent and utilities at the start of the life, before the locale's money scale. */
  monthlyRent: number;
  /** What the rent line is called in the diary. */
  rentLabel: string;
  gear: WorkGear;
  /** Told to the model so a real LLM writes this working life. */
  promptHook: string;
}

export const PROFESSION_INFO: Record<Profession, ProfessionInfo> = {
  student: {
    key: "student",
    label: "Student",
    vibe: "Hostel, lectures, exams and too little sleep",
    startAgeYears: 19,
    startingMoney: 320,
    monthlyPay: 200,
    monthlyRent: 100,
    rentLabel: "hostel and mess fees",
    payLabel: "allowance",
    gear: "backpack",
    promptHook:
      "The character is a college student living in a hostel or shared room on a small allowance. Days are lectures, the library, the campus canteen and late-night study. " +
      "Dilemmas come from exams against college fests and friends, a startup idea against grades, money from home, and what to do after graduating.",
  },
  teacher: {
    key: "teacher",
    label: "Teacher",
    vibe: "Classrooms, staff-room tea and a pile of marking",
    startAgeYears: 24,
    startingMoney: 1000,
    monthlyPay: 1000,
    monthlyRent: 320,
    rentLabel: "rent and bills",
    payLabel: "salary",
    gear: "lanyard",
    promptHook:
      "The character is a school teacher early in their career. Days are lessons, staff-room breaks, marking and lesson plans in the evening. " +
      "Dilemmas come from pushy parents and marks, private tuition for extra money, a struggling pupil, and school management.",
  },
  doctor: {
    key: "doctor",
    label: "Doctor",
    vibe: "Ward rounds, night shifts and canteen dinners",
    startAgeYears: 25,
    startingMoney: 1800,
    monthlyPay: 1800,
    monthlyRent: 560,
    rentLabel: "rent and bills",
    payLabel: "salary",
    gear: "coat",
    promptHook:
      "The character is a junior doctor at a busy hospital. Days are outpatient clinics, ward rounds, emergency calls and night shifts, with meals grabbed in the canteen. " +
      "Dilemmas come from triage under pressure, exhaustion and burnout, a senior's instructions against their own judgment, and what the hours do to the people at home.",
  },
  scientist: {
    key: "scientist",
    label: "Scientist",
    vibe: "Lab bench, experiment logs and grant deadlines",
    startAgeYears: 25,
    startingMoney: 1400,
    monthlyPay: 1400,
    monthlyRent: 440,
    rentLabel: "rent and bills",
    payLabel: "fellowship",
    gear: "labcoat",
    promptHook:
      "The character is a research scientist on a fellowship in a university or institute lab. Days are bench work, experiment logs, group meetings and writing. " +
      "Dilemmas come from results that will not replicate, publication and grant pressure, credit and authorship, and the temptation to tidy the data.",
  },
  construction: {
    key: "construction",
    label: "Site engineer",
    vibe: "Building sites, contractors and monsoon deadlines",
    startAgeYears: 23,
    startingMoney: 1200,
    monthlyPay: 1200,
    monthlyRent: 400,
    rentLabel: "rent and bills",
    payLabel: "salary",
    gear: "hardhat",
    promptHook:
      "The character works on a construction site as a junior site engineer alongside the labour crew. Days start early on an active site: checking work, negotiating with contractors and suppliers, and paperwork in the site office. " +
      "Dilemmas come from safety against deadlines, weather, workers' wages, and contractors who cut corners.",
  },
  designer: {
    key: "designer",
    label: "Designer",
    vibe: "Studio sprints, client feedback and side gigs",
    startAgeYears: 22,
    startingMoney: 1200,
    monthlyPay: 1200,
    monthlyRent: 400,
    rentLabel: "rent and bills",
    payLabel: "salary",
    gear: "headphones",
    promptHook:
      "The character is a junior designer at a small studio. Days are design sprints, reviews with a demanding boss and client feedback. " +
      "Dilemmas come from freelance side jobs, credit for ideas, a big pitch, and long hours against a life outside work.",
  },
};

export const isProfession = (value: unknown): value is Profession => typeof value === "string" && (PROFESSIONS as readonly string[]).includes(value);

export function professionInfo(key: string | null | undefined): ProfessionInfo {
  return isProfession(key) ? PROFESSION_INFO[key] : PROFESSION_INFO[DEFAULT_PROFESSION];
}

/** Starting balance and monthly pay for a profession, in the locale's own money. */
export function professionMoney(key: string | null | undefined, localeCode: string | null | undefined): { startingMoney: number; monthlyPay: number } {
  const info = professionInfo(key);
  const scale = packFor(localeCode).moneyScale;
  return { startingMoney: info.startingMoney * scale, monthlyPay: info.monthlyPay * scale };
}

/** What the life-story and day-plan contracts are told about the character's work. */
export function professionContext(key: string | null | undefined) {
  const info = professionInfo(key);
  return { key: info.key, label: info.label, promptHook: info.promptHook };
}

/** Pay grows with the stage of life, and so does the home that has to be paid for. */
const STAGE = [
  { untilAge: 35, pay: 1, rent: 1 },
  { untilAge: 55, pay: 3, rent: 1.8 },
  { untilAge: Infinity, pay: 2, rent: 1.4 },
];
/** Rent never goes above this, before the locale's money scale (₹20,000 in India). */
const RENT_CAP = 800;

export interface MonthlyBudget {
  pay: number;
  rent: number;
  payLabel: string;
  rentLabel: string;
}

/** What comes in and goes out on payday for this profession, country and age, in the locale's own money. */
export function monthlyBudget(key: string | null | undefined, localeCode: string | null | undefined, ageYears: number): MonthlyBudget {
  const info = professionInfo(key);
  const scale = packFor(localeCode).moneyScale;
  const stage = STAGE.find((s) => ageYears < s.untilAge)!;
  // A student who has grown up is on a salary and pays rent like everyone else.
  const grown = stage.pay > 1 && info.key === "student";
  if (ageYears >= RETIREMENT_AGE) {
    // Retired: a modest pension (₹12,000-18,000 in India) against the bills and the medicines.
    const working = info.key === "student" ? 1200 : info.monthlyPay;
    const pension = Math.min(720, Math.max(480, Math.round(working * 0.4)));
    const costs = Math.min(RENT_CAP, Math.round((info.key === "student" ? 400 : info.monthlyRent) + 200));
    return { pay: pension * scale, rent: costs * scale, payLabel: "pension", rentLabel: "bills and medicines" };
  }
  return {
    pay: Math.round(info.monthlyPay * stage.pay * (grown ? 6 : 1)) * scale,
    rent: Math.min(RENT_CAP, Math.round(info.monthlyRent * stage.rent * (grown ? 4 : 1))) * scale,
    payLabel: grown ? "salary" : info.payLabel,
    rentLabel: grown ? "rent and bills" : info.rentLabel,
  };
}

/** The diary line for a payday. */
export function paydayTitle(budget: MonthlyBudget, localeCode: string | null | undefined): string {
  const label = budget.payLabel.charAt(0).toUpperCase() + budget.payLabel.slice(1);
  return `${budget.payLabel === "salary" ? "Payday" : label + " day"}: ${formatMoney(budget.pay, localeCode)} ${budget.payLabel} in, ${formatMoney(budget.rent, localeCode)} ${budget.rentLabel} out`;
}
