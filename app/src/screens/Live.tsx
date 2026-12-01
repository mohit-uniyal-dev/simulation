import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  LIFE_STARTS_AT_MINUTES,
  ageYearsAt,
  minuteOfDay,
  packFor,
  simDayOf,
  type Character,
  type Decision,
  type NeedKey,
  type NotificationEvent,
  type NowResponse,
  type RecapResponse,
  type Ripple,
  type SimEvent,
} from "@sim/shared";
import { api } from "../api";
import { CatchUpCard } from "../components/CatchUpCard";
import { ChoiceTray, RipplePill } from "../components/ChoiceTray";
import { DevPill } from "../components/DevPill";
import { DiaryDrawer, DiaryHandle } from "../components/DiaryDrawer";
import { NeedRings, NotificationList, TopHud } from "../components/Hud";
import { Stage, type Visitor } from "../components/Stage";
import { Button, ErrorText, type Burst } from "../components/ui";
import { ACTIVITY_LABEL } from "../scenes";
import { colors, fonts, space } from "../theme";
import { Obituary } from "./Obituary";

interface Props {
  character: Character;
  onNewLife: () => void;
  /** Show the tester pill (development builds, and servers running in demo mode). */
  timeSkip: boolean;
  /** Demo servers show the bell all the time, so the notification flow can be tested without push. */
  demoMode: boolean;
  /** Demo servers: lets the tester jump to a ready-made life at another stage. */
  onDemoPreset?: () => void;
}

const REFRESH_MS = 60_000;
const isCatchUp = (n: NotificationEvent) => n.kind === "acted_alone" || n.kind === "major_event";

/**
 * The live view. The server owns the simulation: this screen fetches the current
 * state, ticks the clock locally between fetches, and refetches when the activity
 * ends, every minute, and whenever the app returns to the foreground.
 *
 * Layout: the world fills the screen. The HUD floats over the top of it, the need
 * rings and the diary handle sit in a short tray underneath, and everything else
 * (choices, the diary, the catch-up card) slides over the stage and away again.
 */
export function Live({ character, onNewLife, timeSkip, demoMode, onDemoPreset }: Props) {
  const id = character.id;
  const [now, setNow] = useState<NowResponse | null>(null);
  const [events, setEvents] = useState<SimEvent[]>([]);
  const [cursor, setCursor] = useState<number | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [error, setError] = useState("");
  const [activeDecision, setActiveDecision] = useState<Decision | null>(null);
  const [diaryOpen, setDiaryOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [catchUp, setCatchUp] = useState<{ recap: RecapResponse | null; items: NotificationEvent[] } | null>(null);
  // What the latest decision changed: shown as a pill and as floating badges on the rings.
  const [ripple, setRipple] = useState<{ id: number; ripple: Ripple } | null>(null);
  const [changes, setChanges] = useState<{ id: number; ripple: Ripple } | null>(null);
  const burst = (key: string): Burst | undefined => {
    const value = changes?.ripple.statDeltas[key as keyof Ripple["statDeltas"]];
    return changes && value ? { id: changes.id, value } : undefined;
  };
  // Any change in the balance between two reads (a fare, a payday, the rent, a choice) shows under the money pill.
  const [moneyBurst, setMoneyBurst] = useState<Burst | undefined>(undefined);
  const lastMoney = useRef<number | null>(null);
  const [, setTick] = useState(0);
  const fetchedAt = useRef(0);
  const inFlight = useRef(false);
  const queued = useRef<boolean | null>(null);
  const refreshRef = useRef<(returning?: boolean) => void>(() => undefined);

  const markRead = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    setNow((n) => (n ? { ...n, notifications: n.notifications.filter((x) => !ids.includes(x.id)) } : n));
    api.readNotifications(ids).catch(() => undefined);
  }, []);

  /** `returning` is true when the player has been away (launch, foreground, a time skip). */
  const refresh = useCallback(
    async (returning = false) => {
      if (inFlight.current) {
        // Run once more when the current fetch lands, so a time skip is never missed.
        queued.current = returning || queued.current === true;
        return;
      }
      inFlight.current = true;
      try {
        // In parallel: the server serialises them per character, so this costs one wait, not two.
        const [fresh, page] = await Promise.all([api.now(id), api.timeline(id)]);
        fetchedAt.current = Date.now();
        // An alert for a crossroads that is no longer open has nothing left to say.
        const open = new Set(fresh.pendingDecisions.map((d) => d.id));
        const stale = fresh.notifications.filter((n) => n.kind === "crossroads_open" && !(n.decisionId && open.has(n.decisionId)));
        if (stale.length) {
          fresh.notifications = fresh.notifications.filter((n) => !stale.includes(n));
          api.readNotifications(stale.map((n) => n.id)).catch(() => undefined);
        }
        if (lastMoney.current !== null && fresh.money !== lastMoney.current && fresh.status !== "deceased") {
          setMoneyBurst({ id: Date.now(), value: fresh.money - lastMoney.current });
        }
        lastMoney.current = fresh.money;
        setNow(fresh);
        setEvents(page.events);
        setCursor(page.nextCursor);
        setError("");
        // The server hands a recap over once, so keep it until the player dismisses it.
        const recap = fresh.recapAvailable ? await api.recap(id) : null;
        const items = fresh.notifications.filter(isCatchUp);
        if (fresh.status !== "deceased" && (recap || (returning && items.length > 0))) {
          setCatchUp((prev) => ({ recap: recap ?? prev?.recap ?? null, items }));
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not load the simulation.");
      } finally {
        inFlight.current = false;
        if (queued.current !== null) {
          const again = queued.current;
          queued.current = null;
          refreshRef.current(again);
        }
      }
    },
    [id],
  );
  refreshRef.current = refresh;

  useEffect(() => {
    refresh(true);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh(true);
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

  const clearRipple = useCallback(() => setRipple(null), []);

  // Need nudges: when each need can be nudged again, by game minute.
  const [nudgeReadyAt, setNudgeReadyAt] = useState<Record<string, number>>({});
  const nudge = useCallback(
    async (need: NeedKey) => {
      const done = await api.nudge(id, need);
      setNudgeReadyAt((prev) => ({ ...prev, [need]: done.readyAtSimMinutes }));
      setChanges({ id: Date.now(), ripple: { statDeltas: done.statDeltas, people: [], effect: null } });
      await refreshRef.current();
    },
    [id],
  );

  /** Ends this life early and goes back to the start screen. */
  const startOver = useCallback(async () => {
    await api.abandon(id);
    onNewLife();
  }, [id, onNewLife]);

  if (!now) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>{error || "Loading…"}</Text>
        {error ? <Button label="Try again" onPress={() => refresh(true)} /> : null}
      </View>
    );
  }

  const simDay = simDayOf(simMinutes);
  const age = ageYearsAt(character.startAgeYears, simDay);
  const locale = now.locale;
  const diary = diaryOpen && (
    <DiaryDrawer
      title={now.status === "deceased" ? "Final diary" : "Diary"}
      events={events}
      hasMore={cursor !== null}
      loadingMore={loadingMore}
      onLoadMore={loadMore}
      onClose={() => setDiaryOpen(false)}
      onNewLife={now.status === "deceased" ? undefined : startOver}
      people={now.people}
      want={now.want}
      fear={now.fear}
      mind={now.status === "deceased" ? undefined : now.mind}
      onTrait={async (key, accept) => {
        await api.answerTrait(id, key, accept);
        await refreshRef.current();
      }}
    />
  );

  if (now.status === "deceased") {
    return (
      <View style={styles.afterlife}>
        <ScrollView contentContainerStyle={styles.page}>
          <Obituary character={character} onNewLife={onNewLife} />
          <Button testID="final-diary" variant="secondary" label="Read their diary" onPress={() => setDiaryOpen(true)} />
          <ErrorText>{error}</ErrorText>
        </ScrollView>
        {diary}
      </View>
    );
  }

  const paused = now.status === "paused";
  const activity = now.currentActivity;
  // The caption is what they are doing; the place is named by the scene label above it.
  const caption = activity ? activity.note || `${ACTIVITY_LABEL[activity.type] ?? activity.type} · ${activity.location}` : "Between things";
  const hint = activity ? `${activity.note} ${activity.location}` : "";
  const effect = now.effects.find((e) => e.untilSimMinutes > simMinutes) ?? null;

  // The crossroads closest to running out is the one standing on the stage.
  const pending = now.pendingDecisions.filter((d) => d.expiresAtSimMinutes > simMinutes).sort((a, b) => a.expiresAtSimMinutes - b.expiresAtSimMinutes);
  const front = pending[0];
  const asleep = activity?.type === "sleep";
  const person = front?.presenter.kind === "npc" ? now.people.find((p) => p.id === front.presenter.npcId) : undefined;
  const visitor: Visitor | null =
    front && !activeDecision
      ? {
          // Nobody stands over a sleeper: whoever it is rings instead.
          kind: front.presenter.kind === "npc" && !person ? "self" : asleep && front.presenter.kind !== "self" ? "phone" : front.presenter.kind,
          name: person?.name ?? null,
          role: person?.role ?? null,
          line: front.line ?? front.prompt,
          risky: front.options.some((o) => o.risk === "high"),
          minutesLeft: front.expiresAtSimMinutes - simMinutes,
          more: pending.length - 1,
          disabled: paused,
          onDecide: () => setActiveDecision(front),
        }
      : null;

  function pickNotification(n: NotificationEvent) {
    setBellOpen(false);
    if (n.kind === "crossroads_open") {
      const decision = pending.find((d) => d.id === n.decisionId);
      markRead([n.id]);
      if (decision && !paused) setActiveDecision(decision);
    } else {
      setCatchUp({ recap: null, items: now!.notifications.filter(isCatchUp) });
    }
  }

  function dismissCatchUp() {
    markRead(now!.notifications.filter(isCatchUp).map((n) => n.id));
    setCatchUp(null);
  }

  return (
    <View style={styles.root}>
      <View style={styles.stageWrap}>
        <Stage
          sceneKey={activity?.sceneKey ?? null}
          locale={locale}
          profession={now.profession}
          activityType={activity?.type ?? null}
          minuteOfDay={minuteOfDay(simMinutes)}
          avatar={character.avatar}
          gender={character.gender}
          needs={now.needs}
          thoughts={activity?.thoughts}
          caption={caption}
          hint={hint}
          age={age}
          paused={paused}
          effect={effect?.kind ?? null}
          lowCash={now.lowCash}
          firstMorning={simMinutes < LIFE_STARTS_AT_MINUTES + 60}
          keepsakes={now.keepsakes}
          traits={now.mind.traits.map((t) => t.key)}
          visitor={visitor}
          topInset={effect || paused ? 104 : 78}
        />
        <TopHud
          name={character.name}
          age={age}
          simDay={simDay}
          simMinutes={simMinutes}
          money={now.money}
          locale={locale}
          moneyBurst={moneyBurst}
          lowCash={now.lowCash}
          effect={effect}
          paused={paused}
          showBell={demoMode || now.notifications.length > 0}
          unread={now.notifications.length}
          onBell={() => setBellOpen((o) => !o)}
        />
        {ripple && !activeDecision && <RipplePill key={ripple.id} ripple={ripple.ripple} locale={locale} onDone={clearRipple} />}
        {timeSkip && <DevPill characterId={id} onJumped={() => refresh(true)} onDemoPreset={onDemoPreset} paused={paused} pauseBusy={toggling} onTogglePause={togglePause} onLowCash={async () => {
              await api.setMoney(id, Math.round(packFor(locale).lowCash * 0.6));
              await refresh();
            }}
            onNewLife={() => startOver().catch((e) => setError(e instanceof Error ? e.message : "Could not end this life."))} />}
        {bellOpen && <NotificationList items={now.notifications} onPick={pickNotification} onClose={() => setBellOpen(false)} />}
      </View>

      <View style={styles.tray}>
        <NeedRings
          needs={now.needs}
          bursts={burst}
          locale={locale}
          money={now.money}
          simMinutes={simMinutes}
          asleep={activity?.type === "sleep" || paused}
          nudgeReadyAt={nudgeReadyAt}
          onNudge={nudge}
        />
        {error ? <Text style={styles.trayError}>{error}</Text> : null}
        <DiaryHandle latest={now.latestEntry} onOpen={() => setDiaryOpen(true)} />
      </View>

      {diary}
      {activeDecision && (
        <ChoiceTray
          decision={activeDecision}
          simMinutes={simMinutes}
          characterName={character.name}
          locale={locale}
          onClose={() => setActiveDecision(null)}
          onResolved={(outcome) => {
            setActiveDecision(null);
            if (outcome && !outcome.consequence.fatal) {
              const next = { id: Date.now(), ripple: outcome.ripple };
              setRipple(next);
              setChanges(next);
            }
            refresh();
          }}
        />
      )}
      {catchUp && !activeDecision && (
        <CatchUpCard characterName={character.name} locale={locale} recap={catchUp.recap} items={catchUp.items} onDismiss={dismissCatchUp} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.inkDeep, maxWidth: 520, width: "100%", alignSelf: "center", overflow: "hidden" },
  stageWrap: { flex: 1 },
  tray: { backgroundColor: colors.inkDeep, paddingTop: 12, gap: 6, borderTopWidth: 1, borderTopColor: colors.glassLine },
  trayError: { fontSize: 12, fontFamily: fonts.body, color: "#FF9A9D", textAlign: "center", paddingHorizontal: space.lg },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.md, padding: space.xl, backgroundColor: colors.bg },
  muted: { color: colors.muted, fontSize: 15, fontFamily: fonts.body, textAlign: "center" },
  afterlife: { flex: 1, backgroundColor: colors.bg, maxWidth: 560, width: "100%", alignSelf: "center" },
  page: { padding: space.lg, gap: space.md, paddingBottom: 40 },
});
