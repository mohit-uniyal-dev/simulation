import { useEffect, useRef, type ReactNode } from "react";
import { ActivityIndicator, Animated, Easing, Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";
import { formatMoney, type Ripple, type StatDeltas } from "@sim/shared";
import { NATIVE } from "../anim";
import { Icon, type IconName } from "../art/Icons";
import { colors, fonts, radius, shadow, space } from "../theme";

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

/** A button with a lower lip that compresses when pressed. */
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
        pressed && variant !== "ghost" && styles.buttonPressed,
        off && styles.buttonOff,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={variant === "primary" ? "#FFFFFF" : colors.primary} />
      ) : (
        <Text style={[styles.buttonLabel, variant !== "primary" && { color: colors.primaryDark }]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, swatch, testID }: { label: string; selected: boolean; onPress: () => void; swatch?: string; testID?: string }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      aria-selected={selected}
      onPress={onPress}
      style={[styles.chip,selected && styles.chipSelected]}
    >
      {swatch ? <View style={[styles.swatch, { backgroundColor: swatch }]} /> : null}
      <Text style={[styles.chipLabel, selected && { color: colors.primaryDark, fontFamily: fonts.bodyMedium }]}>{label}</Text>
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
              hitSlop={8}
              style={[styles.dot, n <= value && styles.dotOn, n === value && styles.dotCurrent]}
            />
          ))}
        </View>
        <Text style={[styles.hint, styles.scaleEnd, { textAlign: "right" }]}>{high}</Text>
      </View>
    </View>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  return children ? <Text style={styles.error}>{children}</Text> : null;
}

/** A change to show as a floating badge. A new `id` replays the animation. */
export interface Burst {
  id: number;
  value: number;
}

/** A "+6" or "−10" badge that pops, floats up and fades out. */
export function FloatingDelta({ burst, label, below, testID = "delta-badge" }: { burst?: Burst; label?: (value: number) => string; /** Hang under the parent and drift down, instead of rising from its top. */ below?: boolean; testID?: string }) {
  const float = useRef(new Animated.Value(1)).current;
  const id = burst?.id;
  useEffect(() => {
    if (id === undefined) return;
    float.setValue(0);
    Animated.timing(float, { toValue: 1, duration: 2600, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
  }, [float, id]);

  const value = Math.round(burst?.value ?? 0);
  if (!burst || value === 0) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.delta,
        below && styles.deltaBelow,
        {
          opacity: float.interpolate({ inputRange: [0, 0.1, 0.7, 1], outputRange: [0, 1, 1, 0] }),
          transform: [
            { translateY: float.interpolate({ inputRange: [0, 1], outputRange: below ? [-6, 10] : [0, -34] }) },
            { scale: float.interpolate({ inputRange: [0, 0.12, 0.25, 1], outputRange: [0.6, 1.25, 1, 1] }) },
          ],
        },
      ]}
    >
      <Text testID={testID} style={[styles.deltaText, { backgroundColor: value > 0 ? colors.good : colors.danger }]}>
        {label ? label(value) : `${value > 0 ? "+" : "−"}${Math.abs(value)}`}
      </Text>
    </Animated.View>
  );
}

const STAT_LABELS: [keyof StatDeltas, string][] = [
  ["energy", "Energy"],
  ["hunger", "Hunger"],
  ["mood", "Mood"],
  ["health", "Health"],
  ["social", "Social"],
];

const EFFECT_ICON: Record<string, IconName> = { bandaged: "bandage", exhausted: "tired", inspired: "spark", heartbroken: "heartbreak" };

/** The chips that say what a choice changed: needs, money, people and any status effect. */
export function RippleChips({ ripple, locale, onDark }: { ripple: Ripple; locale: string; onDark?: boolean }) {
  const chip = (key: string, text: string, tone: "up" | "down" | "effect", icon?: IconName) => (
    <View
      key={key}
      testID="ripple-chip"
      style={[
        styles.rippleChip,
        tone === "up" && { backgroundColor: onDark ? "rgba(47,163,107,0.32)" : colors.goodSoft },
        tone === "down" && { backgroundColor: onDark ? "rgba(229,72,77,0.34)" : colors.dangerSoft },
        tone === "effect" && { backgroundColor: onDark ? "rgba(245,165,36,0.32)" : colors.marigoldSoft },
      ]}
    >
      {icon ? <Icon name={icon} size={13} color={onDark ? "#FFFFFF" : colors.ink} /> : null}
      <Text style={[styles.rippleText, { color: onDark ? "#FFFFFF" : colors.ink }]}>{text}</Text>
    </View>
  );
  const sign = (v: number) => (v > 0 ? "+" : "−");
  const items: ReactNode[] = [];
  for (const [key, label] of STAT_LABELS) {
    const v = Math.round(ripple.statDeltas[key] ?? 0);
    if (v) items.push(chip(key, `${sign(v)}${Math.abs(v)} ${label}`, v > 0 ? "up" : "down"));
  }
  const money = Math.round(ripple.statDeltas.money ?? 0);
  if (money) items.push(chip("money", `${money > 0 ? "+" : ""}${formatMoney(money, locale)}`, money > 0 ? "up" : "down"));
  // A change that carried the bond into a new tier names the tier.
  for (const p of ripple.people) items.push(chip(`p-${p.name}`, `${p.name} ${sign(p.delta)}${Math.abs(p.delta)}${p.tier ? ` · ${p.tier}` : ""}`, p.delta > 0 ? "up" : "down"));
  if (ripple.effect) items.push(chip("effect", ripple.effect.label, "effect", EFFECT_ICON[ripple.effect.kind]));
  if (items.length === 0) return <Text style={[styles.hint, onDark && { color: colors.onGlassMuted }]}>Nothing much changed.</Text>;
  return <View style={styles.rippleRow}>{items}</View>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: space.lg, ...shadow(1) },
  sectionRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginBottom: space.sm },
  sectionTitle: { fontSize: 19, lineHeight: 26, fontFamily: fonts.display, color: colors.ink, flexShrink: 1 },
  hint: { fontSize: 12, color: colors.muted, fontFamily: fonts.body },
  button: { minHeight: 50, borderRadius: radius.md, alignItems: "center", justifyContent: "center", paddingHorizontal: space.lg },
  buttonPrimary: { backgroundColor: colors.primary, borderBottomWidth: 4, borderBottomColor: colors.primaryDark },
  buttonSecondary: { backgroundColor: colors.primarySoft, borderBottomWidth: 4, borderBottomColor: "#BFE3E4" },
  buttonPressed: { borderBottomWidth: 1, transform: [{ translateY: 3 }] },
  buttonOff: { opacity: 0.45 },
  buttonLabel: { color: "#FFFFFF", fontSize: 17, fontFamily: fonts.display },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 13, paddingVertical: 9, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card },
  chipSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  chipLabel: { fontSize: 14, color: colors.ink, fontFamily: fonts.body },
  swatch: { width: 14, height: 14, borderRadius: 7, borderWidth: 1, borderColor: "#00000022" },
  scaleTitle: { fontSize: 14, fontFamily: fonts.bodyMedium, color: colors.ink, marginBottom: 6 },
  scaleRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  scaleEnd: { width: 72 },
  scaleDots: { flex: 1, flexDirection: "row", justifyContent: "space-between" },
  dot: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.card },
  dotOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  dotCurrent: { backgroundColor: colors.primary },
  error: { color: colors.danger, fontSize: 13, marginTop: space.sm, fontFamily: fonts.body },
  delta: { position: "absolute", alignSelf: "center", top: -14, zIndex: 5 },
  deltaBelow: { top: 46, right: 4, alignSelf: "flex-end" },
  deltaText: { fontSize: 13, fontFamily: fonts.display, color: "#FFFFFF", paddingHorizontal: 8, paddingVertical: 1, borderRadius: 10, overflow: "hidden", fontVariant: ["tabular-nums"] },
  rippleRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  rippleChip: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill },
  rippleText: { fontSize: 13, fontFamily: fonts.bodyMedium, fontVariant: ["tabular-nums"] },
});
