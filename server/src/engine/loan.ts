import { formatMoney, packFor, type DecisionConsequence, type DecisionOption, type DefaultOutcome, type Presenter } from "@sim/shared";

/**
 * The emergency-loan crossroads. It is not part of any story pack: the simulation raises
 * it when the character has ended two days in a row with nothing in the bank, whatever
 * country or profession the life is set in.
 */

const OPTIONS: DecisionOption[] = [
  { id: "a", label: "Take the loan from home", risk: "low", hint: "The money arrives. So does the worry." },
  { id: "b", label: "Ask work for an advance", risk: "medium", hint: "Less money, and a favour owed" },
  { id: "c", label: "Tough it out alone", risk: "low", hint: "No debt to anyone. No money either." },
];

/** Amounts before the locale's money scale (₹15,000 and ₹9,000 in India). */
const LOAN = 600;
const ADVANCE = 360;

export const isLoanDecision = (options: { label: string }[]) => options.length === OPTIONS.length && options.every((o, i) => o.label === OPTIONS[i]!.label);

interface Family {
  id: string;
  name: string;
}

export function loanOutcome(optionId: string, name: string, localeCode: string | null | undefined, family: Family | null): DecisionConsequence {
  const scale = packFor(localeCode).moneyScale;
  const who = family?.name ?? "home";
  const base = { npcAffinityDeltas: [], factChanges: {}, healthRiskDelta: 0, fatal: false, statusEffect: null };
  if (optionId === "a") {
    return {
      ...base,
      narrative: `${name} said yes. ${formatMoney(LOAN * scale, localeCode)} arrived from ${who} within the hour, with no message attached, which was somehow worse than a lecture. ${name} wrote the amount on the back of an envelope and means to pay it back.`,
      statDeltas: { money: LOAN * scale, mood: -4 },
      npcAffinityDeltas: family ? [{ npcId: family.id, delta: 3 }] : [],
    };
  }
  if (optionId === "b") {
    return {
      ...base,
      narrative: `${name} asked at work, in a voice that tried to make it sound routine. The advance of ${formatMoney(ADVANCE * scale, localeCode)} came with a form to sign and a look that will be remembered at the next review.`,
      statDeltas: { money: ADVANCE * scale, mood: -6, energy: -6 },
    };
  }
  return {
    ...base,
    narrative: `${name} said it was fine, really, and changed the subject. Then walked home, counted what was in the kitchen, and made it last.`,
    statDeltas: { mood: -10, energy: -4, hunger: -8 },
    npcAffinityDeltas: family ? [{ npcId: family.id, delta: -2 }] : [],
  };
}

/** The decision to put in front of the player, in the shape a day plan uses. */
export function loanDecision(name: string, debt: number, localeCode: string | null | undefined, family: Family | null, atMin: number) {
  const alone = loanOutcome("a", name, localeCode, family);
  const defaultOutcome: DefaultOutcome = { narrative: alone.narrative, statDeltas: alone.statDeltas, npcAffinityDeltas: alone.npcAffinityDeltas, statusEffect: null };
  const presenter: Presenter = family ? { kind: "npc", npcId: family.id } : { kind: "phone" };
  const short = debt < 0 ? `${formatMoney(-debt, localeCode)} overdrawn` : "nothing left in the account";
  return {
    atMin,
    expiresAfterMin: 480,
    prompt: `${family?.name ?? "Home"} has worked it out: ${name} has been ${short} for days, skipping meals out and walking to save the fare. There is money if ${name} will take it.`,
    options: OPTIONS,
    defaultOptionId: "a",
    presenter,
    line: family ? "Don't be proud. I'm sending it now. Say yes." : "A call from home: 'We can send something. Just say.'",
    defaultOutcome,
  };
}
