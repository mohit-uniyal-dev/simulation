import { Platform, type ViewStyle } from "react-native";

/**
 * Visual language (see specs/03):
 * - Type: Baloo 2 for names, numbers and buttons; Inter for reading text.
 * - Colour: deep indigo ink for chrome and text, peacock teal for anything tappable,
 *   marigold for money and highlights, a cool off-white for sheets.
 *   Good / warn / danger are reserved for needs and risk.
 * - Depth: the scene is flat; interface pieces float on it as dark glass or raised paper.
 */

export const fonts = {
  display: "Baloo2_700Bold",
  displayMedium: "Baloo2_600SemiBold",
  body: "Inter_400Regular",
  bodyMedium: "Inter_600SemiBold",
};

export const colors = {
  ink: "#1F1B3A",
  inkDeep: "#15122B",
  muted: "#66648A",
  line: "#E1E3EE",
  bg: "#F4F5FA",
  card: "#FFFFFF",
  primary: "#0E8F94",
  primaryDark: "#0A6E73",
  primarySoft: "#DDF3F3",
  marigold: "#F5A524",
  marigoldSoft: "#FFF1D6",
  danger: "#E5484D",
  dangerSoft: "#FDE7E8",
  good: "#2FA36B",
  goodSoft: "#DFF3E8",
  warn: "#E8A13A",
  glass: "rgba(21,18,43,0.66)",
  glassLine: "rgba(255,255,255,0.16)",
  onGlass: "#FFFFFF",
  onGlassMuted: "rgba(255,255,255,0.72)",
  dev: "#22212B",
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const radius = { sm: 10, md: 16, lg: 24, pill: 999 };

/** Colour for a 0-100 need value. */
export function needColor(value: number): string {
  if (value < 20) return colors.danger;
  if (value < 45) return colors.warn;
  return colors.good;
}

/** A soft drop shadow that works on web and native. */
export function shadow(depth: 1 | 2 | 3 = 1): ViewStyle {
  const y = depth * 3;
  const blur = depth * 8;
  const alpha = 0.1 + depth * 0.04;
  return Platform.select<ViewStyle>({
    web: { boxShadow: `0px ${y}px ${blur}px rgba(21,18,43,${alpha})` } as ViewStyle,
    default: {
      shadowColor: "#15122B",
      shadowOffset: { width: 0, height: y },
      shadowOpacity: alpha,
      shadowRadius: blur / 2,
      elevation: depth * 3,
    },
  })!;
}
