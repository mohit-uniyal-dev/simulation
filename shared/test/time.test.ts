import { describe, expect, it } from "vitest";
import { ageYearsAt, formatSimClock, minuteOfDay, simDayOf, simMinutesAt } from "../src";

const start = new Date("2026-01-01T00:00:00Z");
const after = (ms: number) => new Date(start.getTime() + ms);
const MIN = 60_000;

describe("sim clock", () => {
  it("is 0 before the simulation starts", () => {
    expect(simMinutesAt({ simStartedAt: null, totalPausedMs: 0 }, start)).toBe(0);
  });

  it("advances 1 game hour per real minute", () => {
    const clock = { simStartedAt: start, totalPausedMs: 0 };
    expect(simMinutesAt(clock, after(1 * MIN))).toBe(60);
    expect(simMinutesAt(clock, after(1 * MIN + 999))).toBe(60);
  });

  it("completes 1 game day in 24 real minutes", () => {
    const clock = { simStartedAt: start, totalPausedMs: 0 };
    expect(simDayOf(simMinutesAt(clock, after(24 * MIN - 1000)))).toBe(0);
    expect(simMinutesAt(clock, after(24 * MIN))).toBe(1440);
    expect(simDayOf(simMinutesAt(clock, after(24 * MIN)))).toBe(1);
  });

  it("excludes completed pauses", () => {
    const clock = { simStartedAt: start, totalPausedMs: 5 * MIN };
    expect(simMinutesAt(clock, after(6 * MIN))).toBe(60);
  });

  it("freezes while paused", () => {
    const clock = { simStartedAt: start, totalPausedMs: 0, pausedAt: after(2 * MIN) };
    expect(simMinutesAt(clock, after(2 * MIN))).toBe(120);
    expect(simMinutesAt(clock, after(60 * MIN))).toBe(120);
  });

  it("never goes negative", () => {
    const clock = { simStartedAt: start, totalPausedMs: 0 };
    expect(simMinutesAt(clock, after(-5 * MIN))).toBe(0);
  });

  it("derives minute of day and display clock", () => {
    expect(minuteOfDay(1440 + 75)).toBe(75);
    expect(formatSimClock(1440 + 75)).toBe("01:15");
  });
});

describe("aging", () => {
  it("adds one year every 25 game days", () => {
    expect(ageYearsAt(22, 0)).toBe(22);
    expect(ageYearsAt(22, 24)).toBe(22);
    expect(ageYearsAt(22, 25)).toBe(23);
  });

  it("plays age 22 to 80 in about 3-4 real weeks", () => {
    const gameDays = (80 - 22) * 25;
    expect(ageYearsAt(22, gameDays)).toBe(80);
    const realDays = (gameDays * 24) / (60 * 24);
    expect(realDays).toBeGreaterThanOrEqual(21);
    expect(realDays).toBeLessThanOrEqual(28);
  });
});
