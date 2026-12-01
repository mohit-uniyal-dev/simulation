import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  ageYearsAt,
  formatSimClock,
  minuteOfDay,
  simDayOf,
  type Character,
  type NowResponse,
  type SimEvent,
} from "@sim/shared";
import { api } from "../api";
import { DevBar } from "../components/DevBar";
import { SceneCard } from "../components/SceneCard";
import { Timeline } from "../components/Timeline";
import { Button, Card, ErrorText, NeedBar, SectionTitle } from "../components/ui";
import { ACTIVITY_LABEL } from "../scenes";
import { colors, radius, space } from "../theme";

interface Props {
  character: Character;
  onNewLife: () => void;
}

const REFRESH_MS = 60_000;

/**
 * The live view. The server owns the simulation: this screen fetches the current
 * state, ticks the clock locally between fetches, and refetches when the activity
 * ends, every minute, and whenever the app returns to the foreground.
 */
export function Live({ character, onNewLife }: Props) {
  const id = character.id;
  const [now, setNow] = useState<NowResponse | null>(null);
  const [events, setEvents] = useState<SimEvent[]>([]);
  const [cursor, setCursor] = useState<number | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [error, setError] = useState("");
  const [, setTick] = useState(0);
  const fetchedAt = useRef(0);
  const inFlight = useRef(false);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const fresh = await api.now(id);
      const page = await api.timeline(id);
      fetchedAt.current = Date.now();
      setNow(fresh);
      setEvents(page.events);
      setCursor(page.nextCursor);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the simulation.");
    } finally {
      inFlight.current = false;
    }
  }, [id]);

  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  const running = now?.status === "active";
  const elapsed = now && running ? Math.floor((Date.now() - fetchedAt.current) / 1000) : 0;
  const simMinutes = now ? now.simMinutes + elapsed : 0;
  const activityEndsAt = now?.currentActivity?.endsAt ?? Infinity;

  // Tick the on-screen clock once a second (one game minute) while the life is running.
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, [running]);

  // Refetch when the current activity ends or the data is a minute old.
  useEffect(() => {
    if (!running) return;
    const stale = Date.now() - fetchedAt.current >= REFRESH_MS;
    if (simMinutes >= activityEndsAt || stale) refresh();
  }, [running, simMinutes, activityEndsAt, refresh]);

  async function togglePause() {
    if (!now) return;
    setToggling(true);
    try {
      if (now.status === "paused") await api.resume(id);
      else await api.pause(id);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not change the pause state.");
    } finally {
      setToggling(false);
    }
  }

  async function loadMore() {
    if (cursor === null) return;
    setLoadingMore(true);
    try {
      const page = await api.timeline(id, cursor);
      setEvents((prev) => [...prev, ...page.events]);
      setCursor(page.nextCursor);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load earlier entries.");
    } finally {
      setLoadingMore(false);
    }
  }

  if (!now) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>{error || "Loading…"}</Text>
        {error ? <Button label="Try again" onPress={refresh} /> : null}
      </View>
    );
  }

  const simDay = simDayOf(simMinutes);
  const age = ageYearsAt(character.startAgeYears, simDay);
  const deceased = now.status === "deceased";
  const activity = now.currentActivity;
  const caption = activity
    ? `${ACTIVITY_LABEL[activity.type] ?? activity.type} · ${activity.location}`
    : "Between things";
  const deathEvent = events.find((e) => e.kind === "death");

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{character.name}</Text>
            <Text style={styles.sub} testID="clock">
              Age {age} · Day {simDay + 1} · {formatSimClock(simMinutes)}
            </Text>
          </View>
          {!deceased && (
            <Pressable
              testID="pause-button"
              accessibilityRole="button"
              accessibilityLabel={now.status === "paused" ? "Resume the simulation" : "Pause the simulation"}
              disabled={toggling}
              onPress={togglePause}
              style={[styles.pause, toggling && { opacity: 0.5 }]}
            >
              <Text style={styles.pauseLabel}>{now.status === "paused" ? "▶ Resume" : "⏸ Pause"}</Text>
            </Pressable>
          )}
        </View>

        {deceased ? (
          <View style={styles.memorial} testID="memorial">
            <Text style={styles.memorialIcon}>🕊️</Text>
            <Text style={styles.memorialTitle}>
              {character.name} died at {age}
            </Text>
            <Text style={styles.memorialText}>{deathEvent?.narrative ?? "Their life has ended."}</Text>
            <View style={{ marginTop: space.lg, alignSelf: "stretch" }}>
              <Button label="Start a new life" onPress={onNewLife} />
            </View>
          </View>
        ) : (
          <SceneCard
            sceneKey={activity?.sceneKey ?? null}
            activityType={activity?.type ?? null}
            minuteOfDay={minuteOfDay(simMinutes)}
            avatar={character.avatar}
            caption={caption}
            paused={now.status === "paused"}
          />
        )}

        {!deceased && now.pendingDecisions.length > 0 && (
          <View style={styles.banner} testID="decision-banner">
            <Text style={styles.bannerText}>
              🔀 {now.pendingDecisions.length === 1 ? "A crossroads is" : `${now.pendingDecisions.length} crossroads are`} waiting:{" "}
              {now.pendingDecisions[0]!.prompt}
            </Text>
          </View>
        )}

        <Card>
          <View style={styles.statsHeader}>
            <SectionTitle>How they are doing</SectionTitle>
            <Text style={styles.money} testID="money">
              💰 {now.money.toLocaleString()}
            </Text>
          </View>
          <NeedBar label="Energy" icon="⚡" value={now.needs.energy} />
          <NeedBar label="Hunger" icon="🍞" value={now.needs.hunger} />
          <NeedBar label="Mood" icon="🙂" value={now.needs.mood} />
          <NeedBar label="Health" icon="❤️" value={now.needs.health} />
          <NeedBar label="Social" icon="👥" value={now.needs.social} />
        </Card>

        <Card>
          <SectionTitle>Journal</SectionTitle>
          <Timeline events={events} hasMore={cursor !== null} loadingMore={loadingMore} onLoadMore={loadMore} />
        </Card>
        <ErrorText>{error}</ErrorText>
      </ScrollView>

      {__DEV__ && !deceased && <DevBar characterId={id} onJumped={refresh} />}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: space.lg, gap: space.md, paddingBottom: 32, maxWidth: 560, width: "100%", alignSelf: "center" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.md, padding: space.xl },
  muted: { color: colors.muted, fontSize: 15, textAlign: "center" },
  header: { flexDirection: "row", alignItems: "center", gap: space.md, marginTop: space.sm },
  name: { fontSize: 24, fontWeight: "800", color: colors.ink },
  sub: { fontSize: 14, color: colors.muted, fontVariant: ["tabular-nums"] },
  pause: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.md },
  pauseLabel: { fontSize: 14, fontWeight: "700", color: colors.ink },
  banner: { backgroundColor: "#FFF4D6", borderRadius: radius.md, padding: space.md, borderWidth: 1, borderColor: "#F0DCA0" },
  bannerText: { fontSize: 14, color: colors.ink, lineHeight: 20 },
  statsHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  money: { fontSize: 15, fontWeight: "700", color: colors.ink, fontVariant: ["tabular-nums"] },
  memorial: { alignItems: "center", backgroundColor: "#ECE7E1", borderRadius: radius.lg, padding: space.xl },
  memorialIcon: { fontSize: 44 },
  memorialTitle: { fontSize: 20, fontWeight: "800", color: colors.ink, marginTop: space.sm, textAlign: "center" },
  memorialText: { fontSize: 14, color: colors.muted, textAlign: "center", marginTop: 6, lineHeight: 20 },
});
