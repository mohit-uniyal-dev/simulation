import type { EffectRequest, StatDeltas, StatusEffect, StatusEffectKind } from "@sim/shared";

const LABELS: Record<StatusEffectKind, string> = {
  bandaged: "Bandaged",
  exhausted: "Exhausted",
  inspired: "Inspired",
  heartbroken: "Heartbroken",
};

export const effectLabel = (kind: StatusEffectKind) => LABELS[kind];

interface OutcomeLike {
  statDeltas: StatDeltas;
  npcAffinityDeltas?: { npcId: string; delta: number }[];
  statusEffect?: EffectRequest | null;
}

/** The effect an outcome implies when it does not name one. The first matching rule wins. */
function derive(outcome: OutcomeLike, npcRoles: Record<string, string>): EffectRequest | null {
  const d = outcome.statDeltas;
  if ((d.health ?? 0) <= -15) return { kind: "bandaged", days: 2 };
  if ((d.energy ?? 0) <= -20) return { kind: "exhausted", days: 1 };
  if ((d.mood ?? 0) >= 15) return { kind: "inspired", days: 1 };
  const close = (outcome.npcAffinityDeltas ?? []).some(
    (a) => a.delta <= -15 && (npcRoles[a.npcId] === "partner" || npcRoles[a.npcId] === "friend"),
  );
  if (close) return { kind: "heartbroken", days: 2 };
  return null;
}

/** The status effect a resolved decision leaves behind, if any. */
export function effectFor(
  outcome: OutcomeLike,
  npcRoles: Record<string, string>,
  atSimMinutes: number,
  decisionId: string | null,
): StatusEffect | null {
  const request = outcome.statusEffect ?? derive(outcome, npcRoles);
  if (!request) return null;
  return {
    kind: request.kind,
    untilSimMinutes: atSimMinutes + request.days * 1440,
    label: LABELS[request.kind],
    sourceDecisionId: decisionId,
  };
}

/** Effects still running at `simMinutes`, plus "exhausted" whenever energy is very low. */
export function activeEffects(stored: StatusEffect[], energy: number, simMinutes: number): StatusEffect[] {
  const live = stored.filter((e) => e.untilSimMinutes > simMinutes);
  if (energy < 20 && !live.some((e) => e.kind === "exhausted")) {
    live.push({ kind: "exhausted", untilSimMinutes: simMinutes + 60, label: LABELS.exhausted, sourceDecisionId: null });
  }
  return live;
}
