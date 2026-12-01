import { useEffect, useRef, useState } from "react";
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

const firstSentence = (text: string) => {
  const end = text.search(/[.!?](\s|$)/);
  return end === -1 ? text : text.slice(0, end + 1);
};

/** One decision the character made alone: a line of situation, the choice, the outcome. Tap for the whole story. */
function AloneItem({ note, characterName, locale }: { note: NotificationEvent; characterName: string; locale: string }) {
  const [open, setOpen] = useState(false);
  const { payload } = note;
  const situation = payload.prompt ?? note.title;
  const outcome = payload.narrative ?? note.body;
  return (
    <Pressable
      testID="catch-up-item"
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      accessibilityLabel={open ? "Show less" : "Show the whole story"}
      onPress={() => setOpen((o) => !o)}
      style={styles.alone}
    >
      <View style={styles.rowTop}>
        <View style={[styles.icon, { backgroundColor: colors.marigold }]}>
          <Icon name="fork" size={13} color={colors.ink} />
        </View>
        <Text style={styles.what} numberOfLines={open ? undefined : 1} testID="catch-up-situation">
          {payload.presenterName ? `${payload.presenterName.split(" ")[0]}: ` : ""}
          {open ? situation : firstSentence(situation)}
        </Text>
      </View>
      {payload.chosenLabel ? (
        <Text style={styles.chose} testID="catch-up-chose">
          {characterName} chose alone: <Text style={styles.choseLabel}>{payload.chosenLabel}</Text>
        </Text>
      ) : null}
      <Text style={styles.text} numberOfLines={open ? undefined : 2}>
        {open ? outcome : firstSentence(outcome)}
      </Text>
      {payload.ripple ? <RippleChips ripple={payload.ripple} locale={locale} /> : null}
      <Text style={styles.more}>{open ? "Show less" : "Tap for the whole story"}</Text>
    </Pressable>
  );
}

/**
 * Shown over the stage when the player comes back: what the character chose on their own
 * and what it did, then the highlights of the days that were summarised. It stays until
 * the player taps Continue, so a stray tap cannot throw the recap away.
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
      <View style={styles.scrim} />
      <Animated.View testID="catch-up" style={[styles.card, { opacity: pop, transform: [{ translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [-30, 0] }) }] }]}>
        <View style={styles.head}>
          <Text style={styles.kicker} testID="catch-up-window">
            {days > 1 ? `Highlights from your last ${days} days` : "While you were away"}
          </Text>
          <Text style={styles.headline} testID="recap-headline">
            {recap?.headline ?? (alone.length ? `${characterName} made ${alone.length === 1 ? "a decision" : `${alone.length} decisions`} without you.` : `Life went on for ${characterName}.`)}
          </Text>
        </View>

        <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={styles.body}>
          {alone.map((n) => (
            <AloneItem key={n.id} note={n} characterName={characterName} locale={locale} />
          ))}

          {recap?.highlights.map((h, i) => (
            <View key={`h${i}`} style={styles.row} testID="recap-highlight">
              <View style={styles.icon}>
                <Icon name="star" size={13} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle} numberOfLines={2}>
                  Day {h.simDay + 1} · {h.title}
                </Text>
                <Text style={styles.text} numberOfLines={2}>
                  {h.text}
                </Text>
              </View>
            </View>
          ))}

          {events.map((n) => (
            <View key={n.id} style={styles.row} testID="catch-up-event">
              <View style={styles.icon}>
                <Icon name="star" size={13} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle} numberOfLines={2}>
                  {n.title}
                </Text>
                {n.payload.ripple ? <RippleChips ripple={n.payload.ripple} locale={locale} /> : null}
              </View>
            </View>
          ))}
        </ScrollView>

        <View style={styles.foot}>
          <Button testID="catch-up-dismiss" label="Continue" onPress={onDismiss} />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 45, justifyContent: "flex-start" },
  scrim: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(21,18,43,0.5)" },
  card: { marginTop: 70, marginHorizontal: space.md, maxHeight: "76%", backgroundColor: colors.card, borderRadius: radius.lg, overflow: "hidden", ...shadow(3) },
  head: { padding: space.lg, paddingBottom: space.md, backgroundColor: colors.inkDeep },
  kicker: { fontSize: 12, fontFamily: fonts.display, color: colors.marigold, textTransform: "uppercase", letterSpacing: 0.8 },
  headline: { fontSize: 19, lineHeight: 25, fontFamily: fonts.displayMedium, color: "#FFFFFF", marginTop: 2 },
  body: { padding: space.md, gap: space.sm },
  alone: { backgroundColor: colors.marigoldSoft, borderRadius: radius.md, padding: space.md, gap: 5 },
  rowTop: { flexDirection: "row", gap: space.sm, alignItems: "center" },
  row: { flexDirection: "row", gap: space.md, alignItems: "flex-start", paddingHorizontal: 4, paddingVertical: 2 },
  icon: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  what: { flex: 1, fontSize: 13, lineHeight: 19, fontFamily: fonts.body, color: colors.muted },
  chose: { fontSize: 14, lineHeight: 20, fontFamily: fonts.body, color: colors.ink },
  choseLabel: { fontFamily: fonts.bodyMedium, color: colors.ink },
  rowTitle: { fontSize: 14, lineHeight: 20, fontFamily: fonts.bodyMedium, color: colors.ink },
  text: { fontSize: 13, lineHeight: 19, fontFamily: fonts.body, color: colors.muted },
  more: { fontSize: 12, fontFamily: fonts.bodyMedium, color: colors.primaryDark },
  foot: { padding: space.lg, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: colors.line },
});
