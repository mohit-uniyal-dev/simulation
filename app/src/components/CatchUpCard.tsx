import { useEffect, useRef } from "react";
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { NotificationEvent, RecapResponse } from "@sim/shared";
import { NATIVE } from "../anim";
import { Icon } from "../art/Icons";
import { colors, fonts, radius, shadow, space } from "../theme";
import { Button, RippleChips } from "./ui";

interface Props {
  characterName: string;
  locale: string;
  /** The "while you were away" recap, when the absence was long enough to earn one. */
  recap: RecapResponse | null;
  /** Decisions made alone and big events, newest first. */
  items: NotificationEvent[];
  onDismiss: () => void;
}

/**
 * Shown over the stage when the player comes back: what happened, what the character
 * chose on their own, and what it did to their life and the people in it.
 */
export function CatchUpCard({ characterName, locale, recap, items, onDismiss }: Props) {
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 7, tension: 70, useNativeDriver: NATIVE }).start();
  }, [pop]);

  const alone = items.filter((n) => n.kind === "acted_alone");
  // A recap already tells the big events, so they are only listed one by one without it.
  const events = recap ? [] : items.filter((n) => n.kind === "major_event");
  const days = recap ? recap.toSimDay - recap.fromSimDay + 1 : 0;

  return (
    <View style={styles.layer}>
      <Pressable style={styles.scrim} onPress={onDismiss} accessibilityLabel="Dismiss" />
      <Animated.View testID="catch-up" style={[styles.card, { opacity: pop, transform: [{ translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [-30, 0] }) }] }]}>
        <View style={styles.head}>
          <View style={{ flex: 1 }}>
            <Text style={styles.kicker}>While you were away{days > 1 ? ` · ${days} days` : ""}</Text>
            <Text style={styles.headline} testID="recap-headline">
              {recap?.headline ?? (alone.length ? `${characterName} made ${alone.length === 1 ? "a decision" : `${alone.length} decisions`} without you.` : `Life went on for ${characterName}.`)}
            </Text>
          </View>
          <Pressable testID="catch-up-close" accessibilityRole="button" accessibilityLabel="Dismiss" onPress={onDismiss} hitSlop={10} style={styles.close}>
            <Icon name="close" size={15} color={colors.ink} />
          </Pressable>
        </View>

        <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={styles.body}>
          {alone.map((n) => (
            <View key={n.id} style={styles.alone} testID="catch-up-item">
              <View style={styles.rowTop}>
                <View style={[styles.icon, { backgroundColor: colors.marigold }]}>
                  <Icon name="fork" size={14} color={colors.ink} />
                </View>
                <Text style={styles.what}>
                  {n.payload.presenterName ? `${n.payload.presenterName}: ` : ""}
                  {n.payload.prompt ?? n.title}
                </Text>
              </View>
              {n.payload.chosenLabel ? (
                <Text style={styles.chose} testID="catch-up-chose">
                  {characterName} chose alone: <Text style={styles.choseLabel}>{n.payload.chosenLabel}</Text>
                </Text>
              ) : null}
              <Text style={styles.text}>{n.payload.narrative ?? n.body}</Text>
              {n.payload.ripple ? <RippleChips ripple={n.payload.ripple} locale={locale} /> : null}
            </View>
          ))}

          {recap?.highlights.map((h, i) => (
            <View key={`h${i}`} style={styles.row} testID="recap-highlight">
              <View style={styles.icon}>
                <Icon name="star" size={14} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>
                  Day {h.simDay + 1} · {h.title}
                </Text>
                <Text style={styles.text}>{h.text}</Text>
              </View>
            </View>
          ))}

          {events.map((n) => (
            <View key={n.id} style={styles.row} testID="catch-up-item">
              <View style={styles.icon}>
                <Icon name="star" size={14} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{n.title}</Text>
                <Text style={styles.text}>{n.payload.narrative ?? n.body}</Text>
              </View>
            </View>
          ))}
        </ScrollView>

        <View style={styles.foot}>
          <Button testID="catch-up-dismiss" label="Got it" onPress={onDismiss} />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 45, justifyContent: "flex-start" },
  scrim: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(21,18,43,0.5)" },
  card: { marginTop: 70, marginHorizontal: space.md, maxHeight: "76%", backgroundColor: colors.card, borderRadius: radius.lg, overflow: "hidden", ...shadow(3) },
  head: { flexDirection: "row", alignItems: "flex-start", gap: space.md, padding: space.lg, paddingBottom: space.md, backgroundColor: colors.inkDeep },
  kicker: { fontSize: 12, fontFamily: fonts.display, color: colors.marigold, textTransform: "uppercase", letterSpacing: 0.8 },
  headline: { fontSize: 19, lineHeight: 25, fontFamily: fonts.displayMedium, color: "#FFFFFF", marginTop: 2 },
  close: { width: 32, height: 32, borderRadius: 16, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  body: { padding: space.lg, gap: space.md },
  alone: { backgroundColor: colors.marigoldSoft, borderRadius: radius.md, padding: space.md, gap: 7 },
  rowTop: { flexDirection: "row", gap: space.sm, alignItems: "flex-start" },
  row: { flexDirection: "row", gap: space.md, alignItems: "flex-start" },
  icon: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  what: { flex: 1, fontSize: 14, lineHeight: 20, fontFamily: fonts.bodyMedium, color: colors.ink },
  chose: { fontSize: 13, lineHeight: 19, fontFamily: fonts.body, color: colors.ink },
  choseLabel: { fontFamily: fonts.bodyMedium, color: colors.primaryDark },
  rowTitle: { fontSize: 14, lineHeight: 20, fontFamily: fonts.bodyMedium, color: colors.ink },
  text: { fontSize: 13, lineHeight: 19, fontFamily: fonts.body, color: colors.muted },
  foot: { padding: space.lg, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: colors.line },
});
