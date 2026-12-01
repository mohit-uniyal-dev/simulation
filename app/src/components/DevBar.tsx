import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { api } from "../api";
import { colors, radius, space } from "../theme";

interface Props {
  characterId: string;
  onJumped: () => void;
}

/** Real minutes to skip. One real minute is one game hour. */
const JUMPS = [
  { label: "+1 hr", realMinutes: 1 },
  { label: "+1 day", realMinutes: 24 },
  { label: "+1 week", realMinutes: 24 * 7 },
];

/** Development only: skips game time through the dev time-travel endpoint. */
export function DevBar({ characterId, onJumped }: Props) {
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
      <Text style={styles.label}>{error || "DEV · skip game time"}</Text>
      <View style={styles.buttons}>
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
  buttons: { flexDirection: "row", gap: space.sm },
  button: { backgroundColor: "#3A3848", paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.sm },
  buttonLabel: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
});
