import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { api } from "../api";
import { colors, radius, space } from "../theme";

interface Props {
  characterId: string;
  onJumped: () => void;
  /** When set, shows a button that opens the ready-made lives. */
  onDemoPreset?: () => void;
}

/** Real minutes to skip. One real minute is one game hour. */
const JUMPS = [
  { label: "+1 hr", realMinutes: 1 },
  { label: "+1 day", realMinutes: 24 },
  { label: "+1 week", realMinutes: 24 * 7 },
  { label: "+1 year", realMinutes: 24 * 25 },
];

/** For development and demo servers: skips game time through the time-travel endpoint. */
export function DevBar({ characterId, onJumped, onDemoPreset }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function jump(realMinutes: number) {
    setBusy(true);
    setError("");
    try {
      await api.timeTravel(characterId, realMinutes);
      onJumped();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Time travel failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.bar} testID="dev-bar">
      <Text style={styles.label}>{error || "Skip time"}</Text>
      <View style={styles.buttons}>
        {onDemoPreset && (
          <Pressable
            testID="demo-open"
            accessibilityRole="button"
            accessibilityLabel="Open ready-made lives"
            disabled={busy}
            onPress={onDemoPreset}
            style={({ pressed }) => [styles.button, styles.demoButton, pressed && { opacity: 0.6 }]}
          >
            <Text style={styles.buttonLabel}>Lives</Text>
          </Pressable>
        )}
        {JUMPS.map((j) => (
          <Pressable
            key={j.label}
            testID={`dev-jump-${j.realMinutes}`}
            accessibilityRole="button"
            accessibilityLabel={`Skip ${j.label}`}
            disabled={busy}
            onPress={() => jump(j.realMinutes)}
            style={({ pressed }) => [styles.button, (pressed || busy) && { opacity: 0.6 }]}
          >
            <Text style={styles.buttonLabel}>{j.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.dev,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
  },
  label: { color: "#B9B6C9", fontSize: 11, fontWeight: "700", letterSpacing: 0.5, flexShrink: 1 },
  buttons: { flexDirection: "row", gap: 6 },
  button: { backgroundColor: "#3A3848", paddingHorizontal: 10, paddingVertical: 8, borderRadius: radius.sm },
  demoButton: { backgroundColor: colors.primary },
  buttonLabel: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
});
