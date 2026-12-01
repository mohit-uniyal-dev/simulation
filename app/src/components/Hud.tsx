import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { NUDGE_BELOW, formatMoney, formatSimClock, nudgeFor, nudgeSummary, type NeedKey, type NotificationEvent, type StatusEffect } from "@sim/shared";
import { NATIVE, usePulse } from "../anim";
import { Icon, type IconName } from "../art/Icons";
import { colors, fonts, needColor, radius, space } from "../theme";
import { FloatingDelta, type Burst } from "./ui";

// ---------------------------------------------------------------------------
// Top HUD: who, when, how much, plus the bell and pause.
// ---------------------------------------------------------------------------

const EFFECT_ICON: Record<string, IconName> = { bandaged: "bandage", exhausted: "tired", inspired: "spark", heartbroken: "heartbreak" };

function timeLeft(gameMinutes: number): string {
  const left = Math.max(0, gameMinutes);
  const d = Math.floor(left / 1440);
  const h = Math.floor((left % 1440) / 60);
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h` : `${left % 60}m`;
}

interface TopHudProps {
  name: string;
  age: number;
  simDay: number;
  simMinutes: number;
  money: number;
  locale: string;
  moneyBurst?: Burst;
  /** Money is tight: the pill turns amber, or red once the balance is at or below zero. */
  lowCash: boolean;
  effect: StatusEffect | null;
  paused: boolean;
  showBell: boolean;
  unread: number;
  onBell: () => void;
}

export function TopHud(p: TopHudProps) {
  return (
    <View style={styles.hud} pointerEvents="box-none">
      <View style={styles.who} pointerEvents="none">
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>
            {p.name}
          </Text>
          <Text style={styles.age} testID="age">
            {p.age}
          </Text>
        </View>
        <Text style={styles.when} testID="clock" numberOfLines={1}>
          Day {p.simDay + 1} · {formatSimClock(p.simMinutes)}
        </Text>
        {p.effect && (
          <View style={styles.effectChip} testID="status-chip">
            <Icon name={EFFECT_ICON[p.effect.kind] ?? "spark"} size={13} color={colors.ink} />
            <Text style={styles.effectText} numberOfLines={1}>
              {p.effect.label} · {timeLeft(p.effect.untilSimMinutes - p.simMinutes)}
            </Text>
          </View>
        )}
        {p.paused && (
          <View style={[styles.effectChip, { backgroundColor: "#FFFFFF" }]}>
            <Text style={styles.effectText}>Paused</Text>
          </View>
        )}
      </View>

      <View style={styles.right}>
        {p.showBell && (
          <Pressable
            testID="bell"
            accessibilityRole="button"
            accessibilityLabel={p.unread ? `${p.unread} notifications` : "Notifications"}
            onPress={p.onBell}
            hitSlop={6}
            style={styles.round}
          >
            <Icon name="bell" size={20} />
            {p.unread > 0 && (
              <View style={styles.badge} testID="bell-badge">
                <Text style={styles.badgeText}>{p.unread > 9 ? "9+" : p.unread}</Text>
              </View>
            )}
          </Pressable>
        )}
        <View style={[styles.money, p.lowCash && (p.money <= 0 ? styles.moneyEmpty : styles.moneyLow)]}>
          {p.lowCash && <View testID="money-low" />}
          <View style={[styles.coin, p.lowCash && { backgroundColor: p.money <= 0 ? "#FFB3B5" : "#FFE2A8", borderColor: "#FFFFFF" }]} />
          <Text style={styles.moneyText} testID="money">
            {formatMoney(p.money, p.locale)}
          </Text>
          <FloatingDelta below testID="money-delta" burst={p.moneyBurst} label={(v) => `${v > 0 ? "+" : ""}${formatMoney(v, p.locale)}`} />
        </View>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Notification list under the bell.
// ---------------------------------------------------------------------------

const NOTE_ICON: Record<NotificationEvent["kind"], IconName> = { crossroads_open: "fork", acted_alone: "fork", major_event: "star" };

export function NotificationList({ items, onPick, onClose }: { items: NotificationEvent[]; onPick: (n: NotificationEvent) => void; onClose: () => void }) {
  return (
    <>
      <Pressable style={styles.listScrim} onPress={onClose} accessibilityLabel="Close notifications" />
      <View style={styles.list} testID="bell-list">
        <Text style={styles.listTitle}>Notifications</Text>
        {items.length === 0 && <Text style={styles.listEmpty}>Nothing new. You are all caught up.</Text>}
        {items.map((n) => (
          <Pressable key={n.id} testID={`bell-item-${n.kind}`} accessibilityRole="button" onPress={() => onPick(n)} style={styles.listRow}>
            <View style={[styles.listIcon, n.kind === "crossroads_open" && { backgroundColor: colors.marigold }]}>
              <Icon name={NOTE_ICON[n.kind]} size={15} color={n.kind === "crossroads_open" ? colors.ink : "#FFFFFF"} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.listRowTitle} numberOfLines={1}>
                {n.title}
              </Text>
              <Text style={styles.listRowBody} numberOfLines={2}>
                {n.body}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>
    </>
  );
}

// ---------------------------------------------------------------------------
// Need rings.
// ---------------------------------------------------------------------------

const RING = 50;
const STROKE = 5;
const R = (RING - STROKE) / 2;
const CIRC = 2 * Math.PI * R;

interface RingProps {
  name: string;
  icon: IconName;
  value: number;
  burst?: Burst;
  showing: boolean;
  onPress: () => void;
}

function NeedRing({ name, icon, value, burst, showing, onPress }: RingProps) {
  const pct = Math.max(0, Math.min(100, value));
  const anim = useRef(new Animated.Value(pct)).current;
  const [shown, setShown] = useState(pct);
  const pulse = usePulse(520, pct < 20);

  // The ring glides to each new value. Stroke length is not a native-driver property,
  // so the animated number is mirrored into state.
  useEffect(() => {
    const id = anim.addListener(({ value: v }) => setShown(v));
    Animated.timing(anim, { toValue: pct, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => anim.removeListener(id);
  }, [anim, pct]);

  const color = needColor(pct);
  return (
    <Pressable
      testID={`need-ring-${name.toLowerCase()}`}
      accessibilityRole="button"
      accessibilityLabel={`${name} ${Math.round(pct)} of 100`}
      onPress={onPress}
      hitSlop={4}
      style={styles.ringWrap}
    >
      <Animated.View style={[styles.ring, pct < 20 && { transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.1] }) }] }]}>
        <Svg width={RING} height={RING}>
          <Circle cx={RING / 2} cy={RING / 2} r={R} stroke="rgba(255,255,255,0.18)" strokeWidth={STROKE} fill="none" />
          <Circle
            cx={RING / 2}
            cy={RING / 2}
            r={R}
            stroke={color}
            strokeWidth={STROKE}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${CIRC} ${CIRC}`}
            strokeDashoffset={CIRC * (1 - shown / 100)}
            transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
          />
        </Svg>
        <View style={styles.ringIcon}>
          <Icon name={icon} size={20} color={pct < 20 ? colors.danger : "#FFFFFF"} />
        </View>
      </Animated.View>
      <FloatingDelta burst={burst} />
      {showing && (
        <View style={styles.ringTip} pointerEvents="none">
          <Text style={styles.ringTipText}>
            {name} {Math.round(pct)}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const NEEDS: { key: "energy" | "hunger" | "mood" | "health" | "social"; name: string; icon: IconName }[] = [
  { key: "energy", name: "Energy", icon: "energy" },
  { key: "hunger", name: "Hunger", icon: "hunger" },
  { key: "mood", name: "Mood", icon: "mood" },
  { key: "health", name: "Health", icon: "health" },
  { key: "social", name: "Social", icon: "social" },
];

interface NeedRingsProps {
  needs: Record<string, number>;
  bursts: (key: string) => Burst | undefined;
  locale: string;
  money: number;
  simMinutes: number;
  asleep: boolean;
  /** Game minute from which each need can be nudged again. */
  nudgeReadyAt: Record<string, number>;
  /** Does the nudge. Rejects with a message to show when it cannot be done. */
  onNudge: (need: NeedKey) => Promise<void>;
}

/**
 * The five needs. Tapping a ring names it. Tapping one that has dipped below the line
 * offers a nudge: one small thing to do about it, right now.
 */
export function NeedRings({ needs, bursts, locale, money, simMinutes, asleep, nudgeReadyAt, onNudge }: NeedRingsProps) {
  const [showing, setShowing] = useState<NeedKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  const hideLater = (ms: number) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setShowing(null), ms);
  };
  const show = (key: NeedKey) => {
    setError("");
    const low = (needs[key] ?? 0) < NUDGE_BELOW;
    // A second tap on the same low ring puts the offer away.
    if (low && showing === key) {
      setShowing(null);
      return;
    }
    setShowing(key);
    if (low) {
      if (timer.current) clearTimeout(timer.current);
    } else hideLater(2000);
  };

  const offerFor = showing && (needs[showing] ?? 0) < NUDGE_BELOW ? showing : null;
  const option = offerFor ? nudgeFor(offerFor, money, locale) : null;
  const wait = offerFor ? (nudgeReadyAt[offerFor] ?? 0) - simMinutes : 0;

  async function nudge() {
    if (!offerFor) return;
    setBusy(true);
    setError("");
    try {
      await onNudge(offerFor);
      setShowing(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not do that just now.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View>
      {option && offerFor && (
        <View style={styles.nudge} testID="nudge-card">
          <View style={{ flex: 1 }}>
            <Text style={styles.nudgeLabel}>{option.label}</Text>
            <Text style={styles.nudgeGain} testID="nudge-summary">
              {error || (asleep ? "Not while they are asleep." : wait > 0 ? `Just did that. Again in ${timeLeft(wait)}.` : nudgeSummary(option, locale))}
            </Text>
          </View>
          <Pressable
            testID="nudge-button"
            accessibilityRole="button"
            accessibilityLabel={option.label}
            disabled={busy || asleep || wait > 0}
            onPress={nudge}
            hitSlop={6}
            style={({ pressed }) => [styles.nudgeButton, pressed && styles.nudgePressed, (busy || asleep || wait > 0) && { opacity: 0.4 }]}
          >
            <Text style={styles.nudgeButtonText}>{busy ? "…" : "Do it"}</Text>
          </Pressable>
        </View>
      )}
      <View style={styles.rings} testID="need-rings">
        {NEEDS.map((n) => (
          <NeedRing
            key={n.key}
            name={n.name}
            icon={n.icon}
            value={needs[n.key] ?? 0}
            burst={bursts(n.key)}
            showing={showing === n.key && offerFor !== n.key}
            onPress={() => show(n.key)}
          />
        ))}
      </View>
    </View>
  );
}

export const RING_SIZE = RING;
void NATIVE;

const styles = StyleSheet.create({
  hud: { position: "absolute", top: 0, left: 0, right: 0, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", paddingHorizontal: space.md, paddingTop: space.md, gap: space.sm },
  who: { backgroundColor: colors.glass, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1, borderColor: colors.glassLine, flexShrink: 1, alignItems: "flex-start" },
  nameRow: { flexDirection: "row", alignItems: "baseline", gap: 6 },
  name: { fontSize: 21, lineHeight: 25, fontFamily: fonts.display, color: colors.onGlass, flexShrink: 1 },
  age: { fontSize: 15, lineHeight: 25, fontFamily: fonts.displayMedium, color: colors.marigold },
  when: { fontSize: 13, fontFamily: fonts.bodyMedium, color: colors.onGlassMuted, fontVariant: ["tabular-nums"] },
  effectChip: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: colors.marigold, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3, marginTop: 5, maxWidth: "100%" },
  effectText: { flexShrink: 1, fontSize: 12, fontFamily: fonts.bodyMedium, color: colors.ink, fontVariant: ["tabular-nums"] },
  right: { flexDirection: "row", alignItems: "center", gap: 6 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.glass, borderWidth: 1, borderColor: colors.glassLine, alignItems: "center", justifyContent: "center" },
  badge: { position: "absolute", top: -3, right: -3, minWidth: 19, height: 19, borderRadius: 10, backgroundColor: colors.danger, alignItems: "center", justifyContent: "center", paddingHorizontal: 4, borderWidth: 2, borderColor: "#FFFFFF" },
  badgeText: { color: "#FFFFFF", fontSize: 11, fontFamily: fonts.display, lineHeight: 14 },
  money: { height: 44, flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: colors.glass, borderRadius: 22, borderWidth: 1, borderColor: colors.glassLine, paddingLeft: 9, paddingRight: 14 },
  moneyLow: { backgroundColor: "rgba(214,130,10,0.92)", borderColor: "#FFD37A" },
  moneyEmpty: { backgroundColor: "rgba(205,52,58,0.94)", borderColor: "#FFB3B5" },
  coin: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.marigold, borderWidth: 3, borderColor: "#FFD37A" },
  moneyText: { fontSize: 17, fontFamily: fonts.display, color: colors.onGlass, fontVariant: ["tabular-nums"] },
  // Dims the stage, speech bubbles included, so the list is plainly on top.
  listScrim: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(21,18,43,0.55)", zIndex: 29 },
  list: { position: "absolute", top: 66, right: space.md, left: space.md, backgroundColor: colors.card, borderRadius: radius.md, padding: space.md, gap: 4, maxWidth: 420, alignSelf: "flex-end", elevation: 8, zIndex: 30 },
  listTitle: { fontSize: 16, fontFamily: fonts.display, color: colors.ink, marginBottom: 2 },
  listEmpty: { fontSize: 14, fontFamily: fonts.body, color: colors.muted, paddingVertical: space.sm },
  listRow: { flexDirection: "row", gap: space.md, alignItems: "center", paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.line },
  listIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  listRowTitle: { fontSize: 14, fontFamily: fonts.bodyMedium, color: colors.ink },
  listRowBody: { fontSize: 13, fontFamily: fonts.body, color: colors.muted, lineHeight: 18 },
  rings: { flexDirection: "row", justifyContent: "center", gap: 12 },
  nudge: { position: "absolute", left: space.md, right: space.md, bottom: RING + 22, flexDirection: "row", alignItems: "center", gap: space.md, backgroundColor: "#FFFFFF", borderRadius: radius.md, paddingVertical: 10, paddingHorizontal: space.md, borderWidth: 2, borderColor: colors.primary, zIndex: 30 },
  nudgeLabel: { fontSize: 15, fontFamily: fonts.bodyMedium, color: colors.ink },
  nudgeGain: { fontSize: 13, fontFamily: fonts.body, color: colors.muted, fontVariant: ["tabular-nums"], marginTop: 1 },
  nudgeButton: { minHeight: 44, minWidth: 76, paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", borderBottomWidth: 3, borderBottomColor: colors.primaryDark },
  nudgePressed: { borderBottomWidth: 1, transform: [{ translateY: 2 }] },
  nudgeButtonText: { fontSize: 15, fontFamily: fonts.display, color: "#FFFFFF" },
  ringWrap: { alignItems: "center" },
  ring: { width: RING + 8, height: RING + 8, borderRadius: (RING + 8) / 2, backgroundColor: colors.inkDeep, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.glassLine },
  ringIcon: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  ringTip: { position: "absolute", top: -30, backgroundColor: "#FFFFFF", borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 3 },
  ringTipText: { fontSize: 12, fontFamily: fonts.bodyMedium, color: colors.ink, fontVariant: ["tabular-nums"] },
});
