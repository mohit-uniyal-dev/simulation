import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  ageYearsAt,
  formatSimClock,
  minuteOfDay,
  simDayOf,
  type Character,
  type Decision,
  type NowResponse,
  type RecapResponse,
  type SimEvent,
  type StatDeltas,
} from "@sim/shared";
import { api } from "../api";
import { Crossroads, countdown } from "../components/Crossroads";
import { DevBar } from "../components/DevBar";
import { RecapModal } from "../components/RecapModal";
import { SceneCard } from "../components/SceneCard";
import { Timeline } from "../components/Timeline";
import { Button, Card, ErrorText, FloatingDelta, NeedBar, SectionTitle, type Burst } from "../components/ui";
import { ACTIVITY_LABEL } from "../scenes";
import { colors, radius, space } from "../theme";
import { Obituary } from "./Obituary";

interface Props {
  character: Character;
  onNewLife: () => void;
  /** Show the time-skip bar (development builds, and servers running in demo mode). */
  timeSkip: boolean;
  /** Demo servers: lets the tester jump to a ready-made life at another stage. */
  onDemoPreset?: () => void;
}

const REFRESH_MS = 60_000;

/**
 * The live view. The server owns the simulation: this screen fetches the current
 * state, ticks the clock locally between fetches, and refetches when the activity
 * ends, every minute, and whenever the app returns to the foreground.
 */
export function Live({ character, onNewLife, timeSkip, onDemoPreset }: Props) {
  const id = character.id;
  const [now, setNow] = useState<NowResponse | null>(null);
  const [events, setEvents] = useState<SimEvent[]>([]);
  const [cursor, setCursor] = useState<number | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [error, setError] = useState("");
  const [recap, setRecap] = useState<RecapResponse | null>(null);
  const [activeDecision, setActiveDecision] = useState<Decision | null>(null);
  // The stat changes from the latest decision, shown as floating badges on the bars.
  const [changes, setChanges] = useState<{ id: number; deltas: StatDeltas } | null>(null);
  const burst = (key: keyof StatDeltas): Burst | undefined =>
    changes && changes.deltas[key] ? { id: changes.id, value: changes.deltas[key]! } : undefined;
  const [, setTick] = useState(0);
  const fetchedAt = useRef(0);
  const inFlight = useRef(false);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      // In parallel: the server serialises them per character, so this costs one wait, not two.
      const [fresh, page] = await Promise.all([api.now(id), api.timeline(id)]);
      fetchedAt.current = Date.now();
      setNow(fresh);
      setEvents(page.events);
      setCursor(page.nextCursor);
      setError("");
      // The server hands a recap over once, so keep it until the player dismisses it.
      if (fresh.recapAvailable) {
        const away = await api.recap(id);
        if (away) setRecap(away);
      }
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
    ? `${activity.note || (ACTIVITY_LABEL[activity.type] ?? activity.type)} · ${activity.location}`
    : "Between things";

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
          <Obituary character={character} onNewLife={onNewLife} />
        ) : (
          <SceneCard
            sceneKey={activity?.sceneKey ?? null}
            activityType={activity?.type ?? null}
            minuteOfDay={minuteOfDay(simMinutes)}
            avatar={character.avatar}
            needs={now.needs}
            thoughts={activity?.thoughts}
            caption={caption}
            paused={now.status === "paused"}
          />
        )}

        {!deceased &&
          now.pendingDecisions
            .filter((d) => d.expiresAtSimMinutes > simMinutes)
            .map((d) => {
              const risky = d.options.some((o) => o.risk === "high");
              return (
                <View key={d.id} style={[styles.banner, risky && styles.bannerRisky]} testID="decision-card">
                  <Text style={styles.bannerKicker}>
                    🔀 Crossroads{risky ? " · ⚠ includes a high-risk choice" : ""}
                  </Text>
                  <Text style={styles.bannerText}>{d.prompt}</Text>
                  <Text style={styles.bannerTime}>Decide within {countdown(d.expiresAtSimMinutes - simMinutes)}</Text>
                  <Button
                    testID="decide-button"
                    label="Decide"
                    onPress={() => setActiveDecision(d)}
                    disabled={now.status !== "active"}
                  />
                </View>
              );
            })}

        {!deceased && (
        <Card>
          <View style={styles.statsHeader}>
            <SectionTitle>How they are doing</SectionTitle>
            <View>
              <Text style={styles.money} testID="money">
                💰 {now.money.toLocaleString()}
              </Text>
              <FloatingDelta burst={burst("money")} />
            </View>
          </View>
          <NeedBar label="Energy" icon="⚡" value={now.needs.energy} burst={burst("energy")} />
          <NeedBar label="Hunger" icon="🍞" value={now.needs.hunger} burst={burst("hunger")} />
          <NeedBar label="Mood" icon="🙂" value={now.needs.mood} burst={burst("mood")} />
          <NeedBar label="Health" icon="❤️" value={now.needs.health} burst={burst("health")} />
          <NeedBar label="Social" icon="👥" value={now.needs.social} burst={burst("social")} />
        </Card>
        )}

        <Card>
          <SectionTitle>{deceased ? "Final journal" : "Journal"}</SectionTitle>
          <Timeline events={events} hasMore={cursor !== null} loadingMore={loadingMore} onLoadMore={loadMore} />
        </Card>
        <ErrorText>{error}</ErrorText>
      </ScrollView>

      {timeSkip && !deceased && <DevBar characterId={id} onJumped={refresh} onDemoPreset={onDemoPreset} />}

      {activeDecision && (
        <Crossroads
          decision={activeDecision}
          simMinutes={simMinutes}
          characterName={character.name}
          onClose={() => setActiveDecision(null)}
          onResolved={(outcome) => {
            setActiveDecision(null);
            if (outcome && !outcome.consequence.fatal) {
              setChanges({ id: Date.now(), deltas: outcome.consequence.statDeltas });
            }
            refresh();
          }}
        />
      )}
      {recap && !activeDecision && (
        <RecapModal recap={recap} characterName={character.name} onClose={() => setRecap(null)} />
      )}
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
  banner: { backgroundColor: "#FFF4D6", borderRadius: radius.md, padding: space.md, borderWidth: 1, borderColor: "#F0DCA0", gap: 6 },
  bannerRisky: { borderColor: colors.danger, borderWidth: 2 },
  bannerKicker: { fontSize: 12, fontWeight: "700", color: colors.ink, textTransform: "uppercase", letterSpacing: 0.5 },
  bannerText: { fontSize: 15, fontWeight: "600", color: colors.ink, lineHeight: 21 },
  bannerTime: { fontSize: 12, color: colors.muted, fontVariant: ["tabular-nums"], marginBottom: 4 },
  statsHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  money: { fontSize: 15, fontWeight: "700", color: colors.ink, fontVariant: ["tabular-nums"] },
});
