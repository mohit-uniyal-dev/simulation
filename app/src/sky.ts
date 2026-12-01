/** Time-of-day sky: three-stop gradients keyed by hour and blended between keys. */

type RGB = [number, number, number];

interface SkyKey {
  hour: number;
  /** Top, middle and horizon colours. */
  stops: [string, string, string];
  /** How dark the world is, 0 (full daylight) to 0.5 (deep night). */
  dark: number;
}

const KEYS: SkyKey[] = [
  { hour: 0, stops: ["#070B24", "#101A44", "#1B2A5E"], dark: 0.5 },
  { hour: 5, stops: ["#141B4D", "#3B3470", "#8A5A7A"], dark: 0.42 },
  { hour: 6.5, stops: ["#5B7FC7", "#F2A27A", "#FAD9A0"], dark: 0.12 },
  { hour: 9, stops: ["#5AA9E6", "#9CD0F2", "#DDF1FB"], dark: 0 },
  { hour: 13, stops: ["#3E97E0", "#86C5F0", "#D5EEFB"], dark: 0 },
  { hour: 17, stops: ["#5A9FDD", "#A9CDEB", "#F6E3B8"], dark: 0 },
  { hour: 19, stops: ["#3F4E9E", "#E0736B", "#F7B267"], dark: 0.15 },
  { hour: 20.5, stops: ["#1B2259", "#4A3B7A", "#9A5D7E"], dark: 0.38 },
  { hour: 22, stops: ["#0B1030", "#141E4C", "#24306A"], dark: 0.5 },
  { hour: 24, stops: ["#070B24", "#101A44", "#1B2A5E"], dark: 0.5 },
];

const toRgb = (hex: string): RGB => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];
const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const css = (c: RGB) => `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`;

export interface SkyState {
  /** Colours from the top of the sky to the horizon. */
  bands: string[];
  darkness: number;
  /** 0-1 visibility of stars. */
  stars: number;
  /** Sun or moon, positioned as a percentage of the sky area. */
  body: { kind: "sun" | "moon"; x: number; y: number };
}

const SUNRISE = 6;
const SUNSET = 19.25;

export function skyAt(minuteOfDay: number, bandCount = 14): SkyState {
  const hour = (((minuteOfDay / 60) % 24) + 24) % 24;
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1]!.hour <= hour) i++;
  const from = KEYS[i]!;
  const to = KEYS[i + 1]!;
  const t = (hour - from.hour) / (to.hour - from.hour);

  const stops = [0, 1, 2].map((s) => mix(toRgb(from.stops[s]!), toRgb(to.stops[s]!), t)) as [RGB, RGB, RGB];
  const bands: string[] = [];
  for (let b = 0; b < bandCount; b++) {
    const p = bandCount === 1 ? 0 : b / (bandCount - 1);
    bands.push(css(p < 0.5 ? mix(stops[0], stops[1], p * 2) : mix(stops[1], stops[2], (p - 0.5) * 2)));
  }

  const darkness = from.dark + (to.dark - from.dark) * t;
  const day = hour >= SUNRISE && hour < SUNSET;
  const arc = day
    ? (hour - SUNRISE) / (SUNSET - SUNRISE)
    : ((hour - SUNSET + 24) % 24) / (24 - (SUNSET - SUNRISE));

  return {
    bands,
    darkness,
    stars: Math.max(0, Math.min(1, (darkness - 0.2) / 0.25)),
    body: { kind: day ? "sun" : "moon", x: 10 + 80 * arc, y: 26 + (1 - Math.sin(Math.PI * arc)) * 34 },
  };
}

export function dayPartLabel(minuteOfDay: number): string {
  const hour = minuteOfDay / 60;
  if (hour < 5 || hour >= 21.5) return "Night";
  if (hour < 7) return "Dawn";
  if (hour < 17.5) return "Day";
  if (hour < 19.5) return "Dusk";
  return "Evening";
}
