import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { ChooseDecisionResponse, Decision, DecisionOption, StatDeltas } from "@sim/shared";
import { ApiError, api } from "../api";
import { colors, radius, space } from "../theme";
import { Button, ErrorText } from "./ui";

interface Props {
  decision: Decision;
  /** Current game minute, ticking. */
  simMinutes: number;
  characterName: string;
  onClose: () => void;
  /** Called when the sheet closes after a choice (or after it turned out to be too late). */
  onResolved: (outcome: ChooseDecisionResponse | null) => void;
}

const RISK: Record<DecisionOption["risk"], { label: string; fg: string; bg: string }> = {
  low: { label: "Low risk", fg: "#2C7A47", bg: "#E3F4E8" },
  medium: { label: "Some risk", fg: "#9A6A0A", bg: "#FFF1D0" },
  high: { label: "⚠ High risk", fg: "#FFFFFF", bg: colors.danger },
};

const STAT_LABELS: [keyof StatDeltas, string][] = [
  ["energy", "Energy"],
  ["hunger", "Hunger"],
  ["mood", "Mood"],
  ["health", "Health"],
  ["social", "Social"],
  ["money", "Money"],
];

/** Game minutes left, as game hours and the real time that takes (1 game minute = 1 real second). */
export function countdown(gameMinutes: number): string {
  const left = Math.max(0, gameMinutes);
  const h = Math.floor(left / 60);
  const m = left % 60;
  const real = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  return `${h}h ${String(m).padStart(2, "0")}m of their day (${real} for you)`;
}

/** The crossroads sheet: pick an option before it expires, then see what it led to. */
export function Crossroads({ decision, simMinutes, characterName, onClose, onResolved }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [outcome, setOutcome] = useState<ChooseDecisionResponse | null>(null);

  const left = decision.expiresAtSimMinutes - simMinutes;
  const expired = left <= 0 && !outcome;

  async function choose(option: DecisionOption) {
    setBusy(option.id);
    setError("");
    try {
      setOutcome(await api.choose(decision.id, option.id));
    } catch (e) {
      if (e instanceof ApiError && e.code === "decision_expired") {
        setError(`Too late. ${characterName} has already decided alone.`);
      } else {
        setError(e instanceof Error ? e.message : "Could not send the choice.");
      }
    } finally {
      setBusy(null);
    }
  }

  const chosen = outcome && decision.options.find((o) => o.id === outcome.decision.chosenOptionId);
  const deltas = outcome
    ? STAT_LABELS.map(([key, label]) => ({ label, value: Math.round(outcome.consequence.statDeltas[key] ?? 0) })).filter((d) => d.value !== 0)
    : [];

  return (
    <Modal visible transparent animationType="fade" onRequestClose={outcome ? () => onResolved(outcome) : onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet} testID="crossroads">
          <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md }}>
            <Text style={styles.kicker}>🔀 Crossroads</Text>
            <Text style={styles.prompt}>{decision.prompt}</Text>

            {outcome ? (
              <View testID="consequence" style={{ gap: space.md }}>
                <View style={[styles.outcome, outcome.consequence.fatal && styles.outcomeFatal]}>
                  <Text style={styles.outcomeLabel}>You chose: {chosen?.label}</Text>
                  <Text style={styles.narrative}>{outcome.consequence.narrative}</Text>
                </View>
                {deltas.length > 0 && (
                  <View style={styles.deltas}>
                    {deltas.map((d) => (
                      <Text key={d.label} style={[styles.delta, d.value > 0 ? styles.deltaUp : styles.deltaDown]}>
                        {d.value > 0 ? "+" : "−"}
                        {Math.abs(d.value)} {d.label}
                      </Text>
                    ))}
                  </View>
                )}
                {outcome.consequence.fatal && (
                  <Text testID="fatal-note" style={styles.fatal}>
                    {characterName} did not survive this.
                  </Text>
                )}
                <Button testID="consequence-continue" label="Continue" onPress={() => onResolved(outcome)} />
              </View>
            ) : (
              <>
                <Text testID="countdown" style={[styles.countdown, left < 60 && { color: colors.danger }]}>
                  {expired ? "This moment has passed." : `Decide within ${countdown(left)}`}
                </Text>
                {decision.options.map((option) => {
                  const risk = RISK[option.risk];
                  const isDefault = option.id === decision.defaultOptionId;
                  return (
                    <Pressable
                      key={option.id}
                      testID={`option-${option.id}`}
                      accessibilityRole="button"
                      accessibilityLabel={`${option.label}. ${risk.label}.`}
                      disabled={busy !== null || expired}
                      onPress={() => choose(option)}
                      style={({ pressed }) => [
                        styles.option,
                        option.risk === "high" && styles.optionHigh,
                        (pressed || busy === option.id) && { opacity: 0.7 },
                        (expired || (busy !== null && busy !== option.id)) && { opacity: 0.45 },
                      ]}
                    >
                      <View style={styles.optionTop}>
                        <Text style={styles.optionLabel}>{option.label}</Text>
                        <Text testID={`risk-${option.risk}`} style={[styles.risk, { color: risk.fg, backgroundColor: risk.bg }]}>
                          {risk.label}
                        </Text>
                      </View>
                      {option.hint ? <Text style={styles.hint}>{option.hint}</Text> : null}
                      {option.risk === "high" && (
                        <Text style={styles.warning}>This could seriously hurt {characterName}, or worse.</Text>
                      )}
                      {isDefault && <Text style={styles.default}>What {characterName} would do alone</Text>}
                    </Pressable>
                  );
                })}
                <ErrorText>{error}</ErrorText>
                <Button variant="ghost" label={expired || error ? "Close" : "Decide later"} onPress={error ? () => onResolved(null) : onClose} disabled={busy !== null} />
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "#00000080", justifyContent: "flex-end", alignItems: "center" },
  sheet: { backgroundColor: colors.bg, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, maxHeight: "90%", width: "100%", maxWidth: 560 },
  kicker: { fontSize: 13, fontWeight: "700", color: colors.primary, textTransform: "uppercase", letterSpacing: 0.6 },
  prompt: { fontSize: 19, fontWeight: "700", color: colors.ink, lineHeight: 26 },
  countdown: { fontSize: 13, color: colors.muted, fontVariant: ["tabular-nums"] },
  option: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: space.md, gap: 4 },
  optionHigh: { borderColor: colors.danger, borderWidth: 2 },
  optionTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm },
  optionLabel: { flex: 1, fontSize: 16, fontWeight: "700", color: colors.ink },
  risk: { fontSize: 12, fontWeight: "700", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, overflow: "hidden" },
  hint: { fontSize: 14, color: colors.muted },
  warning: { fontSize: 13, color: colors.danger, fontWeight: "600" },
  default: { fontSize: 12, color: colors.muted, fontStyle: "italic" },
  outcome: { backgroundColor: colors.primarySoft, borderRadius: radius.md, padding: space.md, gap: 6 },
  outcomeFatal: { backgroundColor: "#F6DAD6" },
  outcomeLabel: { fontSize: 13, fontWeight: "700", color: colors.muted },
  narrative: { fontSize: 16, color: colors.ink, lineHeight: 23 },
  deltas: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  delta: { fontSize: 13, fontWeight: "700", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, overflow: "hidden" },
  deltaUp: { color: "#2C7A47", backgroundColor: "#E3F4E8" },
  deltaDown: { color: colors.danger, backgroundColor: "#F9E1DE" },
  fatal: { fontSize: 15, fontWeight: "700", color: colors.danger, textAlign: "center" },
});
