export const colors = {
  bg: "#F6F1EA",
  card: "#FFFFFF",
  ink: "#2B2A33",
  muted: "#7A7785",
  line: "#E6DFD5",
  primary: "#5B4BDB",
  primarySoft: "#ECE9FF",
  danger: "#C8453B",
  good: "#3DA35D",
  warn: "#E0A030",
  dev: "#22212B",
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const radius = { sm: 8, md: 14, lg: 20 };

/** Colour for a 0-100 need value. */
export function needColor(value: number): string {
  if (value < 20) return colors.danger;
  if (value < 45) return colors.warn;
  return colors.good;
}
