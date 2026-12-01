import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { api } from "../api";
import { Icon } from "../art/Icons";
import { colors, fonts, radius, space } from "../theme";

interface Props {
  characterId: string;
  onJumped: () => void;
  /** When set, the popover offers the ready-made lives. */
  onDemoPreset?: () => void;
  /** Real lives never pause; testers can stop the clock from here. */
  paused: boolean;
  pauseBusy: boolean;
  onTogglePause: () => void;
  /** Ends this life and goes back to the start screen, in one tap. */
  onNewLife: () => void;
  /** Drops the balance under the low-cash line, to see the tension without waiting for it. */
  onLowCash: () => Promise<void>;
}

/** Real minutes to skip. One real minute is one game hour. */
const JUMPS = [
  { label: "+1 hour", realMinutes: 1 },
  { label: "+1 day", realMinutes: 24 },
  { label: "+1 week", realMinutes: 24 * 7 },
  { label: "+1 year", realMinutes: 24 * 25 },
];

/**
 * Tester controls, kept out of the way: a small pill on the stage that opens a popover
 * for skipping game time and switching to a ready-made life.
 */
export function DevPill({ characterId, onJumped, onDemoPreset, paused, pauseBusy, onTogglePause, onNewLife, onLowCash }: Props) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function jump(realMinutes: number) {
    setBusy(true);
    setError("");
    try {
      await api.timeTravel(characterId, realMinutes);
      onJumped();
      // Out of the way, so the tester sees where they have landed.
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Time travel failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      {open && (
        <View style={styles.pop} testID="dev-bar">
          <Text style={styles.label}>{error || "Skip time"}</Text>
          <View style={styles.grid}>
            {JUMPS.map((j) => (
              <Pressable
                key={j.label}
                testID={`dev-jump-${j.realMinutes}`}
                accessibilityRole="button"
                accessibilityLabel={`Skip ${j.label}`}
                disabled={busy}
                onPress={() => jump(j.realMinutes)}
                style={({ pressed }) => [styles.button, (pressed || busy) && { opacity: 0.55 }]}
              >
                <Text style={styles.buttonText}>{j.label}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable
            testID="pause-button"
            accessibilityRole="button"
            accessibilityLabel={paused ? "Resume the simulation" : "Pause the simulation"}
            disabled={pauseBusy || busy}
            onPress={onTogglePause}
            style={({ pressed }) => [styles.button, styles.wide, (pressed || pauseBusy) && { opacity: 0.55 }]}
          >
            <Icon name={paused ? "play" : "pause"} size={14} />
            <Text style={styles.buttonText}>{paused ? "Resume" : "Pause"}</Text>
          </Pressable>
          <Pressable
            testID="dev-low-cash"
            accessibilityRole="button"
            accessibilityLabel="Make money tight"
            disabled={busy}
            onPress={async () => {
              setBusy(true);
              setError("");
              try {
                await onLowCash();
              } catch (e) {
                setError(e instanceof Error ? e.message : "Could not change the balance");
              } finally {
                setBusy(false);
              }
            }}
            style={({ pressed }) => [styles.button, styles.wide, (pressed || busy) && { opacity: 0.55 }]}
          >
            <Text style={styles.buttonText}>Low cash</Text>
          </Pressable>
          <Pressable
            testID="dev-new-life"
            accessibilityRole="button"
            accessibilityLabel="End this life and start a new one"
            disabled={busy}
            onPress={onNewLife}
            style={({ pressed }) => [styles.button, styles.wide, pressed && { opacity: 0.55 }]}
          >
            <Text style={styles.buttonText}>New life</Text>
          </Pressable>
          {onDemoPreset && (
            <Pressable
              testID="demo-open"
              accessibilityRole="button"
              accessibilityLabel="Open ready-made lives"
              disabled={busy}
              onPress={onDemoPreset}
              style={({ pressed }) => [styles.button, styles.wide, styles.lives, pressed && { opacity: 0.55 }]}
            >
              <Text style={[styles.buttonText, { color: colors.ink }]}>Ready-made lives</Text>
            </Pressable>
          )}
        </View>
      )}
      <Pressable
        testID="dev-pill"
        accessibilityRole="button"
        accessibilityLabel={open ? "Close tester controls" : "Open tester controls"}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((o) => !o)}
        hitSlop={8}
        style={[styles.pill, open && { backgroundColor: colors.marigold }]}
      >
        <Icon name={open ? "close" : "wrench"} size={13} color={open ? colors.ink : "#FFFFFF"} />
        <Text style={[styles.pillText, open && { color: colors.ink }]}>{paused ? "Dev · paused" : "Dev"}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", right: space.md, bottom: space.md, alignItems: "flex-end", gap: 6, zIndex: 25 },
  pill: { flexDirection: "row", alignItems: "center", gap: 5, height: 32, paddingHorizontal: 11, borderRadius: 16, backgroundColor: colors.glass, borderWidth: 1, borderColor: colors.glassLine },
  pillText: { fontSize: 13, fontFamily: fonts.display, color: "#FFFFFF" },
  pop: { width: 212, backgroundColor: colors.dev, borderRadius: radius.md, padding: space.md, gap: space.sm, borderWidth: 1, borderColor: colors.glassLine },
  label: { fontSize: 12, fontFamily: fonts.bodyMedium, color: colors.onGlassMuted },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  button: { width: 91, minHeight: 40, borderRadius: radius.sm, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
  buttonText: { fontSize: 14, fontFamily: fonts.bodyMedium, color: "#FFFFFF" },
  wide: { width: "100%", flexDirection: "row", gap: 7 },
  lives: { backgroundColor: colors.marigold },
});
