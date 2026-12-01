import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { formatSimClock, presentationForName, type NowResponse, type SimEvent } from "@sim/shared";
import { NATIVE } from "../anim";
import { Icon, type IconName } from "../art/Icons";
import { avatarForPerson } from "../options";
import { ACTIVITY_ICON } from "../scenes";
import { AvatarBust } from "./Avatar";
import { colors, fonts, radius, space } from "../theme";
import { Button, Chip } from "./ui";

function iconFor(e: SimEvent): IconName {
  if (e.kind === "death") return "dove";
  if (e.kind === "decision_result") return "fork";
  if (e.kind === "notable") return "star";
  return (e.activityType && ACTIVITY_ICON[e.activityType]) || "star";
}

/** The strip at the bottom of the live view: the newest diary line, and the way in to the rest. */
export function DiaryHandle({ latest, onOpen }: { latest: { title: string; simMinutes: number } | null; onOpen: () => void }) {
  // A short upward drag opens the drawer, the same as a tap.
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => g.dy < -8 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderRelease: (_, g) => {
          if (g.dy < -24) onOpen();
        },
      }),
    [onOpen],
  );
  return (
    <View {...pan.panHandlers}>
      <Pressable testID="diary-handle" accessibilityRole="button" accessibilityLabel="Open the diary" onPress={onOpen} style={styles.handle}>
        <View style={styles.grip} />
        <View style={styles.handleRow}>
          <Icon name="book" size={16} color={colors.marigold} />
          <Text style={styles.handleTitle}>Diary</Text>
          <Text style={styles.handleLatest} numberOfLines={1}>
            {latest ? `${formatSimClock(latest.simMinutes)} · ${latest.title}` : "Nothing yet. Give it a moment."}
          </Text>
        </View>
      </Pressable>
    </View>
  );
}

interface DrawerProps {
  events: SimEvent[];
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  onClose: () => void;
  title?: string;
  /** When set, the header offers to end this life early. Resolves once the life has ended. */
  onNewLife?: () => Promise<void>;
  /** Everyone the character knows, for the People tab. */
  people?: NowResponse["people"];
  /** The one thing they want and the one thing they fear, shown in the header. */
  want?: { text: string } | null;
  fear?: { text: string } | null;
  /** Traits held and on offer, for the Mind tab. */
  mind?: NowResponse["mind"];
  /** Takes an offered trait to heart, or sets it aside. */
  onTrait?: (key: string, accept: boolean) => Promise<void>;
}

type Person = NowResponse["people"][number];

/** Bond tiers read as colour as well as words: cold to warm. */
const TIER_STYLE: Record<Person["tier"], { bg: string; fg: string }> = {
  estranged: { bg: colors.danger, fg: "#FFFFFF" },
  tense: { bg: colors.marigoldSoft, fg: "#8A5A06" },
  acquaintance: { bg: "#E6E8F3", fg: colors.muted },
  close_friend: { bg: colors.goodSoft, fg: "#1F7A4D" },
  confidant: { bg: colors.primary, fg: "#FFFFFF" },
};

/** One person: who they are to the character, how close, and how things stand. */
function PersonRow({ person }: { person: Person }) {
  const tier = TIER_STYLE[person.tier];
  return (
    <View style={styles.person} testID="person-row">
      <AvatarBust avatar={avatarForPerson(person.name, person.role)} gender={presentationForName(person.name)} size={48} />
      <View style={{ flex: 1 }}>
        <View style={styles.personTop}>
          <Text style={styles.personName} numberOfLines={1}>
            {person.name}
          </Text>
          <View style={[styles.tier, { backgroundColor: tier.bg }]} testID={`tier-${person.tier}`}>
            <Text style={[styles.tierText, { color: tier.fg }]}>{person.tierLabel}</Text>
          </View>
        </View>
        <Text style={styles.personRole} numberOfLines={1}>
          {person.roleLabel}
        </Text>
        <Text style={styles.personStatus}>{person.status}</Text>
      </View>
    </View>
  );
}

/** The diary: newest first, grouped by game day. Slides up over the stage; drag the header down to close. */
export function DiaryDrawer({ events, hasMore, loadingMore, onLoadMore, onClose, title = "Diary", onNewLife, people = [], want, fear, mind, onTrait }: DrawerProps) {
  const [tab, setTab] = useState<"diary" | "people" | "mind">("diary");
  const [answering, setAnswering] = useState<string | null>(null);
  async function answer(key: string, accept: boolean) {
    if (!onTrait) return;
    setAnswering(key);
    try {
      await onTrait(key, accept);
    } catch {
      // The offer stays on the table; nothing is lost.
    } finally {
      setAnswering(null);
    }
  }
  const [confirming, setConfirming] = useState(false);
  const [ending, setEnding] = useState(false);
  const [endError, setEndError] = useState("");
  async function endLife() {
    if (!onNewLife) return;
    setEnding(true);
    setEndError("");
    try {
      await onNewLife();
    } catch (e) {
      setEndError(e instanceof Error ? e.message : "Could not end this life.");
      setEnding(false);
    }
  }
  const [filter, setFilter] = useState<"all" | "highlights">("all");
  const slide = useRef(new Animated.Value(0)).current;
  const drag = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(slide, { toValue: 1, duration: 300, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
  }, [slide]);
  const close = () => Animated.timing(slide, { toValue: 0, duration: 200, useNativeDriver: NATIVE }).start(() => onClose());
  const closeRef = useRef(close);
  closeRef.current = close;

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
        onPanResponderRelease: (_, g) => {
          if (g.dy > 90 || g.vy > 0.9) closeRef.current();
          Animated.spring(drag, { toValue: 0, friction: 8, useNativeDriver: NATIVE }).start();
        },
      }),
    [drag],
  );

  const shown = filter === "all" ? events : events.filter((e) => e.importance >= 3 || e.kind !== "routine");
  let lastDay = -1;
  return (
    <View style={styles.layer}>
      <Animated.View style={[styles.scrim, { opacity: slide }]}>
        <Pressable style={{ flex: 1 }} onPress={close} accessibilityLabel="Close the diary" />
      </Animated.View>
      <Animated.View
        testID="diary-drawer"
        style={[styles.drawer, { transform: [{ translateY: Animated.add(slide.interpolate({ inputRange: [0, 1], outputRange: [700, 0] }), drag) }] }]}
      >
        <View {...pan.panHandlers} style={styles.head}>
          <View style={[styles.grip, { backgroundColor: colors.line }]} />
          <View style={styles.headRow}>
            <Text style={styles.title}>{title}</Text>
            {onNewLife && !confirming && (
              <Pressable testID="diary-new-life" accessibilityRole="button" onPress={() => setConfirming(true)} hitSlop={8} style={styles.newLife}>
                <Text style={styles.newLifeText}>Start new life</Text>
              </Pressable>
            )}
            <Pressable testID="diary-close" accessibilityRole="button" accessibilityLabel="Close the diary" onPress={close} hitSlop={10} style={styles.close}>
              <Icon name="close" size={16} color={colors.ink} />
            </Pressable>
          </View>
          {confirming && (
            <View style={styles.confirm} testID="new-life-confirm">
              <Text style={styles.confirmTitle}>End this life early and start fresh?</Text>
              <Text style={styles.confirmText}>Your current character's story will end here.</Text>
              {endError ? <Text style={[styles.confirmText, { color: colors.danger }]}>{endError}</Text> : null}
              <View style={styles.confirmRow}>
                <View style={{ flex: 1 }}>
                  <Button testID="new-life-cancel" variant="secondary" label="Keep living" onPress={() => setConfirming(false)} disabled={ending} />
                </View>
                <Pressable
                  testID="new-life-yes"
                  accessibilityRole="button"
                  disabled={ending}
                  onPress={endLife}
                  style={({ pressed }) => [styles.end, (pressed || ending) && { opacity: 0.6 }]}
                >
                  <Text style={styles.endText}>{ending ? "Ending…" : "End this life"}</Text>
                </Pressable>
              </View>
            </View>
          )}
          {(want || fear) && (
            <View style={styles.aims}>
              {want && (
                <View style={styles.aim} testID="want-line">
                  <Icon name="star" size={13} color={colors.marigold} />
                  <Text style={styles.aimKind}>Wants</Text>
                  <Text style={styles.aimText} numberOfLines={1}>
                    {want.text}
                  </Text>
                </View>
              )}
              {fear && (
                <View style={styles.aim} testID="fear-line">
                  <Icon name="warning" size={13} color={colors.danger} />
                  <Text style={styles.aimKind}>Fears</Text>
                  <Text style={styles.aimText} numberOfLines={1}>
                    {fear.text}
                  </Text>
                </View>
              )}
            </View>
          )}
          {people.length > 0 && (
            <View style={styles.tabs} accessibilityRole="tablist">
              {(mind ? (["diary", "people", "mind"] as const) : (["diary", "people"] as const)).map((key) => (
                <Pressable
                  key={key}
                  testID={`diary-tab-${key}`}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: tab === key }}
                  aria-selected={tab === key}
                  onPress={() => setTab(key)}
                  style={[styles.tab, styles.tabRow, tab === key && styles.tabOn]}
                >
                  <Text style={[styles.tabText, tab === key && styles.tabTextOn]}>{key === "diary" ? "Diary" : key === "people" ? `People · ${people.length}` : "Mind"}</Text>
                  {key === "mind" && mind && mind.offers.length > 0 && <View style={styles.tabDot} testID="mind-dot" />}
                </Pressable>
              ))}
            </View>
          )}
          {tab === "diary" && (
            <View style={styles.filters}>
              <Chip testID="diary-filter-all" label="Everything" selected={filter === "all"} onPress={() => setFilter("all")} />
              <Chip testID="diary-filter-highlights" label="Highlights" selected={filter === "highlights"} onPress={() => setFilter("highlights")} />
            </View>
          )}
        </View>
        {tab === "mind" && mind ? (
          <ScrollView contentContainerStyle={styles.list}>
            <View testID="mind-panel" style={{ gap: space.sm }}>
              {mind.offers.map((o) => (
                <View key={o.key} style={styles.offer} testID={`trait-offer-${o.key}`}>
                  <Text style={styles.offerKicker}>A pattern has shown</Text>
                  <Text style={styles.traitName}>{o.name}</Text>
                  <Text style={styles.traitHow}>{o.earnedBy}.</Text>
                  <Text style={styles.traitEffect}>{o.effect}</Text>
                  <Text style={styles.traitHow}>Take it to heart and it is theirs for life.</Text>
                  <View style={styles.offerRow}>
                    <View style={{ flex: 1 }}>
                      <Button testID={`trait-decline-${o.key}`} variant="secondary" label="Not them" onPress={() => answer(o.key, false)} disabled={answering !== null} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Button testID={`trait-accept-${o.key}`} label="That's them" onPress={() => answer(o.key, true)} busy={answering === o.key} disabled={answering !== null} />
                    </View>
                  </View>
                </View>
              ))}
              {mind.traits.map((t) => (
                <View key={t.key} style={styles.trait} testID={`trait-${t.key}`}>
                  <View style={styles.personTop}>
                    <Text style={styles.traitName}>{t.name}</Text>
                    <Text style={styles.traitDay}>Since day {t.day + 1}</Text>
                  </View>
                  <Text style={styles.traitEffect}>{t.effect}</Text>
                  <Text style={styles.traitHow}>Earned: {t.earnedBy.charAt(0).toLowerCase() + t.earnedBy.slice(1)}.</Text>
                </View>
              ))}
              {mind.traits.length < mind.slots && (
                // One card for the places still open, however many there are.
                <View style={styles.openSlot} testID="mind-open">
                  <View style={styles.slotRow}>
                    {Array.from({ length: mind.slots }, (_, i) => (
                      <View key={i} testID={i < mind.traits.length ? "trait-filled-slot" : "trait-open-slot"} style={[styles.slotDot, i < mind.traits.length && styles.slotDotOn]} />
                    ))}
                    <Text style={styles.slotCount}>
                      {mind.traits.length} of {mind.slots} traits
                    </Text>
                  </View>
                  <Text style={styles.openSlotTitle}>{mind.traits.length === 0 ? "No traits yet" : mind.slots - mind.traits.length === 1 ? "One place still open" : "Two places still open"}</Text>
                  <Text style={styles.openSlotText}>
                    Traits are earned, not chosen. When the same kind of thing has happened three times (late nights, paying choices, putting people first, working while worn out), a trait is offered here.
                  </Text>
                </View>
              )}
            </View>
          </ScrollView>
        ) : tab === "people" ? (
          <ScrollView contentContainerStyle={styles.list}>
            <View testID="people-list" style={{ gap: space.sm }}>
              {/* Closest first; the strained ones are at the bottom, not hidden. */}
              {[...people]
                .sort((a, b) => b.affinity - a.affinity)
                .map((p) => (
                  <PersonRow key={p.id} person={p} />
                ))}
            </View>
          </ScrollView>
        ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {shown.length === 0 ? (
            <Text style={styles.empty}>{events.length === 0 ? "Nothing has happened yet. Give it a moment." : "No highlights yet. The quiet days count too."}</Text>
          ) : (
            <View testID="timeline">
              {shown.map((e) => {
                const header = e.simDay !== lastDay;
                lastDay = e.simDay;
                const big = e.importance >= 3;
                return (
                  <View key={e.id}>
                    {header && <Text style={styles.day}>Day {e.simDay + 1}</Text>}
                    <View style={[styles.item, big && styles.itemBig, e.kind === "death" && styles.itemDeath]} testID="diary-entry">
                      <View style={[styles.itemIcon, big && { backgroundColor: colors.marigold }]}>
                        <Icon name={iconFor(e)} size={15} color={big ? colors.ink : colors.primaryDark} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <View style={styles.titleRow}>
                          <Text style={[styles.itemTitle, big && { fontFamily: fonts.bodyMedium }]}>{e.title}</Text>
                          <Text style={styles.time}>{formatSimClock(e.simMinutes)}</Text>
                        </View>
                        {e.narrative ? <Text style={styles.narrative}>{e.narrative}</Text> : null}
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
          {hasMore && <Button variant="secondary" label="Show earlier entries" onPress={onLoadMore} busy={loadingMore} />}
        </ScrollView>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  handle: { paddingTop: 6, paddingBottom: 10, paddingHorizontal: space.lg, minHeight: 44 },
  grip: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.3)", marginBottom: 8 },
  handleRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  handleTitle: { fontSize: 15, fontFamily: fonts.display, color: "#FFFFFF" },
  handleLatest: { flex: 1, fontSize: 13, fontFamily: fonts.body, color: colors.onGlassMuted, fontVariant: ["tabular-nums"] },
  layer: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, justifyContent: "flex-end", zIndex: 35 },
  scrim: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(21,18,43,0.45)" },
  drawer: { height: "80%", backgroundColor: colors.bg, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, overflow: "hidden" },
  head: { paddingTop: 8, paddingHorizontal: space.lg, paddingBottom: space.sm, backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.line },
  headRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  title: { fontSize: 22, fontFamily: fonts.display, color: colors.ink, flex: 1 },
  newLife: { minHeight: 36, justifyContent: "center", paddingHorizontal: 12, marginRight: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line },
  newLifeText: { fontSize: 13, fontFamily: fonts.bodyMedium, color: colors.muted },
  confirm: { backgroundColor: colors.dangerSoft, borderRadius: radius.md, padding: space.md, gap: 4, marginTop: space.sm, marginBottom: 4 },
  confirmTitle: { fontSize: 15, lineHeight: 21, fontFamily: fonts.bodyMedium, color: colors.ink },
  confirmText: { fontSize: 13, lineHeight: 19, fontFamily: fonts.body, color: colors.muted },
  confirmRow: { flexDirection: "row", gap: space.sm, marginTop: space.sm, alignItems: "stretch" },
  end: { flex: 1, minHeight: 50, borderRadius: radius.md, backgroundColor: colors.danger, alignItems: "center", justifyContent: "center", borderBottomWidth: 4, borderBottomColor: "#B5363A" },
  endText: { fontSize: 16, fontFamily: fonts.display, color: "#FFFFFF" },
  close: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center" },
  filters: { flexDirection: "row", gap: space.sm, marginTop: space.sm },
  aims: { gap: 3, marginTop: 2 },
  aim: { flexDirection: "row", alignItems: "center", gap: 6 },
  aimKind: { fontSize: 12, fontFamily: fonts.display, color: colors.muted, textTransform: "uppercase", letterSpacing: 0.6, width: 48 },
  aimText: { flex: 1, fontSize: 14, fontFamily: fonts.bodyMedium, color: colors.ink },
  tabs: { flexDirection: "row", backgroundColor: colors.bg, borderRadius: radius.pill, padding: 3, marginTop: space.sm },
  tab: { flex: 1, minHeight: 38, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  tabOn: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  tabRow: { flexDirection: "row", gap: 6 },
  tabDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.marigold },
  offer: { backgroundColor: colors.marigoldSoft, borderRadius: radius.md, padding: space.md, gap: 3, borderWidth: 2, borderColor: colors.marigold },
  offerKicker: { fontSize: 12, fontFamily: fonts.display, color: "#8A5A06", textTransform: "uppercase", letterSpacing: 0.6 },
  offerRow: { flexDirection: "row", gap: space.sm, marginTop: space.sm },
  trait: { backgroundColor: colors.card, borderRadius: radius.md, padding: space.md, gap: 3 },
  traitName: { fontSize: 17, fontFamily: fonts.display, color: colors.ink, flex: 1 },
  traitDay: { fontSize: 12, fontFamily: fonts.body, color: colors.muted },
  traitEffect: { fontSize: 14, lineHeight: 20, fontFamily: fonts.bodyMedium, color: colors.primaryDark },
  traitHow: { fontSize: 13, lineHeight: 19, fontFamily: fonts.body, color: colors.muted },
  openSlot: { borderRadius: radius.md, padding: space.md, borderWidth: 1.5, borderColor: colors.line, borderStyle: "dashed" },
  openSlotTitle: { fontSize: 16, fontFamily: fonts.display, color: colors.ink, marginTop: 6 },
  openSlotText: { fontSize: 13, lineHeight: 19, fontFamily: fonts.body, color: colors.muted },
  slotRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  slotDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.card },
  slotDotOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  slotCount: { fontSize: 12, fontFamily: fonts.bodyMedium, color: colors.muted, marginLeft: 4 },
  tabText: { fontSize: 14, fontFamily: fonts.bodyMedium, color: colors.muted },
  tabTextOn: { color: colors.ink, fontFamily: fonts.display },
  person: { flexDirection: "row", gap: space.md, alignItems: "flex-start", backgroundColor: colors.card, borderRadius: radius.md, padding: space.md },
  personTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm },
  personName: { flex: 1, fontSize: 16, fontFamily: fonts.display, color: colors.ink },
  personRole: { fontSize: 12, fontFamily: fonts.body, color: colors.muted },
  personStatus: { fontSize: 13, lineHeight: 19, fontFamily: fonts.body, color: colors.ink, marginTop: 4 },
  tier: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  tierText: { fontSize: 12, fontFamily: fonts.bodyMedium },
  list: { padding: space.lg, paddingBottom: 40, gap: space.md },
  empty: { fontSize: 14, fontFamily: fonts.body, color: colors.muted },
  day: { fontSize: 13, fontFamily: fonts.display, color: colors.muted, textTransform: "uppercase", letterSpacing: 0.8, marginTop: space.md, marginBottom: 6 },
  item: { flexDirection: "row", gap: space.md, paddingVertical: 8, paddingHorizontal: 8, borderRadius: radius.sm },
  itemBig: { backgroundColor: colors.marigoldSoft, marginVertical: 2 },
  itemDeath: { backgroundColor: "#E6E8F3" },
  itemIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" },
  titleRow: { flexDirection: "row", justifyContent: "space-between", gap: space.sm },
  itemTitle: { flex: 1, fontSize: 14, lineHeight: 20, fontFamily: fonts.body, color: colors.ink },
  time: { fontSize: 12, fontFamily: fonts.body, color: colors.muted, fontVariant: ["tabular-nums"], marginTop: 2 },
  narrative: { fontSize: 13, lineHeight: 19, fontFamily: fonts.body, color: colors.muted, marginTop: 2 },
});
