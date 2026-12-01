import { useEffect, useRef, type ReactNode } from "react";
import { ActivityIndicator, Animated, Easing, Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";
import { NATIVE } from "../anim";
import { colors, needColor, radius, space } from "../theme";

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionTitle({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <View style={styles.sectionRow}>
      <Text style={styles.sectionTitle}>{children}</Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "ghost";
  disabled?: boolean;
  busy?: boolean;
  testID?: string;
}

export function Button({ label, onPress, variant = "primary", disabled, busy, testID }: ButtonProps) {
  const off = disabled || busy;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === "primary" && styles.buttonPrimary,
        variant === "secondary" && styles.buttonSecondary,
        off && styles.buttonOff,
        pressed && { opacity: 0.8 },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={variant === "primary" ? "#FFFFFF" : colors.primary} />
      ) : (
        <Text style={[styles.buttonLabel, variant !== "primary" && { color: colors.primary }]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, swatch }: { label: string; selected: boolean; onPress: () => void; swatch?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      {swatch ? <View style={[styles.swatch, { backgroundColor: swatch }]} /> : null}
      <Text style={[styles.chipLabel, selected && { color: colors.primary, fontWeight: "700" }]}>{label}</Text>
    </Pressable>
  );
}

export function ChipRow({ children }: { children: ReactNode }) {
  return <View style={styles.chipRow}>{children}</View>;
}

/** Five tappable steps for a 1-5 trait. */
export function Scale({ title, low, high, value, onChange }: { title: string; low: string; high: string; value: number; onChange: (v: number) => void }) {
  return (
    <View style={{ marginBottom: space.md }}>
      <Text style={styles.scaleTitle}>{title}</Text>
      <View style={styles.scaleRow}>
        <Text style={[styles.hint, styles.scaleEnd]}>{low}</Text>
        <View style={styles.scaleDots}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable
              key={n}
              accessibilityRole="button"
              accessibilityLabel={`${title} ${n} of 5`}
              accessibilityState={{ selected: n === value }}
              onPress={() => onChange(n)}
              hitSlop={6}
              style={[styles.dot, n <= value && styles.dotOn, n === value && styles.dotCurrent]}
            />
          ))}
        </View>
        <Text style={[styles.hint, styles.scaleEnd, { textAlign: "right" }]}>{high}</Text>
      </View>
    </View>
  );
}

/** A change to show as a floating badge. A new `id` replays the animation. */
export interface Burst {
  id: number;
  value: number;
}

/** A "+6" or "−10" badge that pops, floats up and fades out. */
export function FloatingDelta({ burst }: { burst?: Burst }) {
  const float = useRef(new Animated.Value(1)).current;
  const id = burst?.id;
  useEffect(() => {
    if (id === undefined) return;
    float.setValue(0);
    Animated.timing(float, { toValue: 1, duration: 2400, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
  }, [float, id]);

  const value = Math.round(burst?.value ?? 0);
  if (!burst || value === 0) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.delta,
        {
          opacity: float.interpolate({ inputRange: [0, 0.1, 0.7, 1], outputRange: [0, 1, 1, 0] }),
          transform: [
            { translateY: float.interpolate({ inputRange: [0, 1], outputRange: [4, -26] }) },
            { scale: float.interpolate({ inputRange: [0, 0.12, 0.25, 1], outputRange: [0.6, 1.25, 1, 1] }) },
          ],
        },
      ]}
    >
      <Text testID="delta-badge" style={[styles.deltaText, value > 0 ? styles.deltaUp : styles.deltaDown]}>
        {value > 0 ? "+" : "−"}
        {Math.abs(value).toLocaleString()}
      </Text>
    </Animated.View>
  );
}

/** A 0-100 bar whose fill glides to each new value. */
export function NeedBar({ label, icon, value, burst }: { label: string; icon: string; value: number; burst?: Burst }) {
  const pct = Math.max(0, Math.min(100, value));
  const fill = useRef(new Animated.Value(pct)).current;
  useEffect(() => {
    // Width is a layout property, so this one cannot use the native driver.
    Animated.timing(fill, { toValue: pct, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [fill, pct]);

  return (
    <View style={styles.need} accessibilityLabel={`${label} ${Math.round(pct)} of 100`}>
      <Text style={styles.needLabel}>
        {icon} {label}
      </Text>
      <View style={styles.needTrack}>
        <Animated.View
          style={[
            styles.needFill,
            { width: fill.interpolate({ inputRange: [0, 100], outputRange: ["0%", "100%"] }), backgroundColor: needColor(pct) },
          ]}
        />
      </View>
      <Text style={styles.needValue}>{Math.round(pct)}</Text>
      <FloatingDelta burst={burst} />
    </View>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  return children ? <Text style={styles.error}>{children}</Text> : null;
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: space.lg, borderWidth: 1, borderColor: colors.line },
  sectionRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginBottom: space.sm },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: colors.ink },
  hint: { fontSize: 12, color: colors.muted },
  button: { minHeight: 46, borderRadius: radius.md, alignItems: "center", justifyContent: "center", paddingHorizontal: space.lg },
  buttonPrimary: { backgroundColor: colors.primary },
  buttonSecondary: { backgroundColor: colors.primarySoft },
  buttonOff: { opacity: 0.45 },
  buttonLabel: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  chipSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  chipLabel: { fontSize: 14, color: colors.ink },
  swatch: { width: 14, height: 14, borderRadius: 7, borderWidth: 1, borderColor: "#00000022" },
  scaleTitle: { fontSize: 14, fontWeight: "600", color: colors.ink, marginBottom: 6 },
  scaleRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  scaleEnd: { width: 72 },
  scaleDots: { flex: 1, flexDirection: "row", justifyContent: "space-between" },
  dot: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.card },
  dotOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  dotCurrent: { backgroundColor: colors.primary },
  need: { flexDirection: "row", alignItems: "center", gap: space.sm, marginBottom: 6 },
  needLabel: { width: 92, fontSize: 13, color: colors.ink },
  needTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: colors.line, overflow: "hidden" },
  needFill: { height: 10, borderRadius: 5 },
  needValue: { width: 28, textAlign: "right", fontSize: 12, color: colors.muted, fontVariant: ["tabular-nums"] },
  delta: { position: "absolute", right: 34, top: -8 },
  deltaText: { fontSize: 13, fontWeight: "800", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, overflow: "hidden" },
  deltaUp: { color: "#FFFFFF", backgroundColor: colors.good },
  deltaDown: { color: "#FFFFFF", backgroundColor: colors.danger },
  error: { color: colors.danger, fontSize: 13, marginTop: space.sm },
});
