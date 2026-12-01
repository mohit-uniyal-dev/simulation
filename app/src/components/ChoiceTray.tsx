import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { ChooseDecisionResponse, Decision, DecisionOption, Ripple } from "@sim/shared";
import { NATIVE } from "../anim";
import { ApiError, api } from "../api";
import { Icon } from "../art/Icons";
import { colors, fonts, radius, shadow, space } from "../theme";
import { clockLeft } from "./Stage";
import { Button, ErrorText, RippleChips } from "./ui";

interface Props {
  decision: Decision;
  /** Current game minute, ticking. */
  simMinutes: number;
  characterName: string;
  locale: string;
  onClose: () => void;
  /** Called when the tray closes after a choice (or after it turned out to be too late). */
  onResolved: (outcome: ChooseDecisionResponse | null) => void;
}

const RISK: Record<DecisionOption["risk"], { label: string; edge: string; fg: string; bg: string }> = {
  low: { label: "Low risk", edge: colors.good, fg: "#1F7A4D", bg: colors.goodSoft },
  medium: { label: "Some risk", edge: colors.warn, fg: "#8A5A06", bg: colors.marigoldSoft },
  high: { label: "High risk", edge: colors.danger, fg: "#FFFFFF", bg: colors.danger },
};

/**
 * The choices for a crossroads, as cards that rise from the bottom of the stage.
 * The world stays visible behind them. After a pick, the same tray shows what it led to.
 */
export function ChoiceTray({ decision, simMinutes, characterName, locale, onClose, onResolved }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [outcome, setOutcome] = useState<ChooseDecisionResponse | null>(null);
  const rise = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(rise, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
  }, [rise]);

  const left = decision.expiresAtSimMinutes - simMinutes;
  const expired = left <= 0 && !outcome;

  async function choose(option: DecisionOption) {
    setBusy(option.id);
    setError("");
    try {
      setOutcome(await api.choose(decision.id, option.id));
    } catch (e) {
      if (e instanceof ApiError && e.code === "decision_expired") setError(`Too late. ${characterName} has already decided alone.`);
      else setError(e instanceof Error ? e.message : "Could not send the choice.");
    } finally {
      setBusy(null);
    }
  }

  const chosen = outcome && decision.options.find((o) => o.id === outcome.decision.chosenOptionId);

  return (
    <View style={styles.layer}>
      <Pressable style={styles.scrim} onPress={outcome ? () => onResolved(outcome) : busy ? undefined : onClose} accessibilityLabel="Close" />
      <Animated.View
        testID="crossroads"
        style={[styles.tray, { opacity: rise, transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [80, 0] }) }] }]}
      >
        <View style={styles.grip} />
        <ScrollView contentContainerStyle={styles.body} bounces={false}>
          <View style={styles.kickerRow}>
            <Icon name="fork" size={15} color={colors.marigold} />
            <Text style={styles.kicker}>Crossroads</Text>
            {!outcome && (
              <Text testID="countdown" style={[styles.countdown, left < 60 && { color: "#FF9A9D" }]}>
                {expired ? "This moment has passed" : `${clockLeft(left)} left to decide`}
              </Text>
            )}
          </View>
          <Text style={styles.prompt}>{decision.prompt}</Text>

          {outcome ? (
            <View testID="consequence" style={{ gap: space.md }}>
              <View style={[styles.outcome, outcome.consequence.fatal && styles.outcomeFatal]}>
                <Text style={styles.outcomeLabel}>You chose: {chosen?.label}</Text>
                <Text style={styles.narrative}>{outcome.consequence.narrative}</Text>
              </View>
              {!outcome.consequence.fatal && <RippleChips ripple={outcome.ripple} locale={locale} onDark />}
              {outcome.consequence.fatal && (
                <Text testID="fatal-note" style={styles.fatal}>
                  {characterName} did not survive this.
                </Text>
              )}
              <Button testID="consequence-continue" label="Continue" onPress={() => onResolved(outcome)} />
            </View>
          ) : (
            <>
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
                      { borderLeftColor: risk.edge },
                      (pressed || busy === option.id) && styles.optionPressed,
                      (expired || (busy !== null && busy !== option.id)) && { opacity: 0.45 },
                    ]}
                  >
                    <View style={styles.optionTop}>
                      <Text style={styles.optionLabel}>{option.label}</Text>
                      <View testID={`risk-${option.risk}`} style={[styles.risk, { backgroundColor: risk.bg }]}>
                        {option.risk === "high" && <Icon name="warning" size={11} color="#FFFFFF" />}
                        <Text style={[styles.riskText, { color: risk.fg }]}>{risk.label}</Text>
                      </View>
                    </View>
                    {option.hint ? <Text style={styles.hint}>{option.hint}</Text> : null}
                    {option.risk === "high" && <Text style={styles.warning}>This could seriously hurt {characterName}, or worse.</Text>}
                    {isDefault && <Text style={styles.default}>What {characterName} would do alone</Text>}
                  </Pressable>
                );
              })}
              <ErrorText>{error}</ErrorText>
              <Pressable
                accessibilityRole="button"
                disabled={busy !== null}
                onPress={error ? () => onResolved(null) : onClose}
                hitSlop={8}
                style={styles.later}
              >
                <Text style={styles.laterText}>{expired || error ? "Close" : "Decide later"}</Text>
              </Pressable>
            </>
          )}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

/** A short summary of what the last choice changed. Floats over the stage, then fades. */
export function RipplePill({ ripple, locale, onDone }: { ripple: Ripple; locale: string; onDone: () => void }) {
  const life = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const run = Animated.sequence([
      Animated.spring(life, { toValue: 1, friction: 7, tension: 80, useNativeDriver: NATIVE }),
      Animated.delay(6500),
      Animated.timing(life, { toValue: 0, duration: 400, useNativeDriver: NATIVE }),
    ]);
    run.start(({ finished }) => finished && onDone());
    return () => run.stop();
  }, [life, onDone]);
  return (
    <Animated.View
      testID="ripple-pill"
      pointerEvents="none"
      style={[styles.ripple, { opacity: life, transform: [{ translateY: life.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }]}
    >
      <Text style={styles.rippleTitle}>What changed</Text>
      <RippleChips ripple={ripple} locale={locale} onDark />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  layer: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, justifyContent: "flex-end", zIndex: 40 },
  scrim: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(21,18,43,0.35)" },
  tray: { maxHeight: "78%", backgroundColor: colors.inkDeep, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, borderTopWidth: 1, borderColor: colors.glassLine },
  grip: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.3)", marginTop: 8 },
  body: { padding: space.lg, paddingTop: space.md, gap: space.md },
  kickerRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  kicker: { fontSize: 13, fontFamily: fonts.display, color: colors.marigold, textTransform: "uppercase", letterSpacing: 0.8, flex: 1 },
  countdown: { fontSize: 13, fontFamily: fonts.bodyMedium, color: colors.onGlassMuted, fontVariant: ["tabular-nums"] },
  prompt: { fontSize: 18, lineHeight: 25, fontFamily: fonts.displayMedium, color: "#FFFFFF" },
  option: { backgroundColor: "#FFFFFF", borderRadius: radius.md, padding: space.md, gap: 4, borderLeftWidth: 6, borderBottomWidth: 4, borderBottomColor: "#C9CBDD", ...shadow(1) },
  optionPressed: { borderBottomWidth: 1, transform: [{ translateY: 3 }], opacity: 0.85 },
  optionTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: space.sm },
  optionLabel: { flex: 1, fontSize: 16, lineHeight: 21, fontFamily: fonts.bodyMedium, color: colors.ink },
  risk: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3 },
  riskText: { fontSize: 11, fontFamily: fonts.bodyMedium },
  hint: { fontSize: 13, lineHeight: 18, fontFamily: fonts.body, color: colors.muted },
  warning: { fontSize: 13, fontFamily: fonts.bodyMedium, color: colors.danger },
  default: { fontSize: 12, fontFamily: fonts.body, color: colors.primaryDark },
  later: { alignSelf: "center", minHeight: 40, justifyContent: "center", paddingHorizontal: space.lg },
  laterText: { fontSize: 15, fontFamily: fonts.bodyMedium, color: colors.onGlassMuted },
  outcome: { backgroundColor: "rgba(255,255,255,0.08)", borderRadius: radius.md, padding: space.md, gap: 6, borderWidth: 1, borderColor: colors.glassLine },
  outcomeFatal: { borderColor: colors.danger, backgroundColor: "rgba(229,72,77,0.16)" },
  outcomeLabel: { fontSize: 13, fontFamily: fonts.bodyMedium, color: colors.marigold },
  narrative: { fontSize: 15, lineHeight: 22, fontFamily: fonts.body, color: "#FFFFFF" },
  fatal: { fontSize: 15, fontFamily: fonts.display, color: "#FF9A9D", textAlign: "center" },
  ripple: { position: "absolute", left: space.md, right: space.md, bottom: 72, backgroundColor: colors.glass, borderRadius: radius.md, borderWidth: 1, borderColor: colors.glassLine, padding: space.md, gap: 6, zIndex: 20 },
  rippleTitle: { fontSize: 12, fontFamily: fonts.display, color: colors.marigold, textTransform: "uppercase", letterSpacing: 0.8 },
});
