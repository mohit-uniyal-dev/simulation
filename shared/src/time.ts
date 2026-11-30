import {
  GAME_DAYS_PER_YEAR,
  REAL_MS_PER_SIM_MINUTE,
  SIM_MINUTES_PER_DAY,
} from "./constants";

export interface SimClockInput {
  /** Real time the simulation started. Null before the character is confirmed. */
  simStartedAt: Date | null;
  /** Total real milliseconds spent paused in completed pauses. */
  totalPausedMs: number;
  /** Set while the character is currently paused. */
  pausedAt?: Date | null;
}

/** Whole game minutes elapsed since the simulation started, excluding paused time. */
export function simMinutesAt(clock: SimClockInput, now: Date): number {
  if (!clock.simStartedAt) return 0;
  const effectiveNow = clock.pausedAt ? clock.pausedAt.getTime() : now.getTime();
  const elapsedMs = effectiveNow - clock.simStartedAt.getTime() - clock.totalPausedMs;
  return Math.max(0, Math.floor(elapsedMs / REAL_MS_PER_SIM_MINUTE));
}

export function simDayOf(simMinutes: number): number {
  return Math.floor(simMinutes / SIM_MINUTES_PER_DAY);
}

/** Minute within the current game day, 0-1439. */
export function minuteOfDay(simMinutes: number): number {
  return simMinutes % SIM_MINUTES_PER_DAY;
}

export function ageYearsAt(startAgeYears: number, simDay: number): number {
  return startAgeYears + Math.floor(simDay / GAME_DAYS_PER_YEAR);
}

/** "HH:MM" game clock for display. */
export function formatSimClock(simMinutes: number): string {
  const m = minuteOfDay(simMinutes);
  const hh = String(Math.floor(m / 60)).padStart(2, "0");
  const mm = String(m % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}
