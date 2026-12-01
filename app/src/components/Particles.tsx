import { memo, type ReactNode } from "react";
import { Animated, Text, View, type ViewStyle } from "react-native";
import { scatter, useCycle } from "../anim";
import { Icon } from "../art/Icons";
import { fonts } from "../theme";

export type ParticleKind = "dust" | "steam" | "leaves" | "notes" | "bubbles" | "zzz" | "sparkles" | "rain";

interface Spec {
  count: number;
  durationMs: number;
  /** Vertical travel in pixels; negative rises, positive falls. */
  travelY: number;
  /** Sideways drift in pixels over one pass. */
  driftX: number;
  render: (index: number) => ReactNode;
}

const dot = (size: number, color: string, extra: ViewStyle = {}) => (
  <View style={[{ width: size, height: size, borderRadius: size, backgroundColor: color }, extra]} />
);

const SPECS: Record<ParticleKind, Spec> = {
  dust: { count: 10, durationMs: 9000, travelY: -60, driftX: 16, render: (i) => dot(2 + scatter(i, 9) * 2.5, "#FFFFFFB0") },
  steam: { count: 4, durationMs: 2600, travelY: -44, driftX: 8, render: (i) => dot(8 + scatter(i, 9) * 7, "#FFFFFF99") },
  leaves: {
    count: 6,
    durationMs: 7000,
    travelY: 260,
    driftX: 80,
    render: (i) => (
      <View style={{ width: 12, height: 7, borderRadius: 6, backgroundColor: i % 2 ? "#6FBF73" : "#E0A030", transform: [{ rotate: `${scatter(i, 3) * 90}deg` }] }} />
    ),
  },
  notes: {
    count: 4,
    durationMs: 4200,
    travelY: -80,
    driftX: 18,
    render: (i) => <Text style={{ fontSize: 18, color: "#FFE9A8", fontFamily: fonts.display }}>{i % 2 ? "♪" : "♫"}</Text>,
  },
  bubbles: { count: 7, durationMs: 4600, travelY: -110, driftX: 10, render: (i) => dot(7 + scatter(i, 9) * 8, "#FFFFFF40", { borderWidth: 1, borderColor: "#FFFFFFCC" }) },
  zzz: {
    count: 3,
    durationMs: 3000,
    travelY: -50,
    driftX: 30,
    render: () => <Text style={{ fontSize: 18, color: "#FFFFFF", fontFamily: fonts.display }}>z</Text>,
  },
  sparkles: { count: 5, durationMs: 2200, travelY: -46, driftX: 6, render: (i) => <Icon name="spark" size={10 + scatter(i, 9) * 8} color="#FFD25F" /> },
  rain: { count: 5, durationMs: 1100, travelY: 34, driftX: -4, render: () => <View style={{ width: 2.5, height: 9, borderRadius: 2, backgroundColor: "#8FC3EA" }} /> },
};

function Particle({ kind, index, width, height, animated }: { kind: ParticleKind; index: number; width: number; height: number; animated: boolean }) {
  const spec = SPECS[kind];
  const progress = useCycle(spec.durationMs * (0.8 + scatter(index, 10) * 0.5), index / spec.count, animated);
  const sway = (scatter(index, 11) - 0.3) * spec.driftX * 2;
  const falling = spec.travelY > 0;
  return (
    <Animated.View
      style={{
        position: "absolute",
        left: scatter(index, 12) * width,
        top: falling ? 0 : height - 6 - scatter(index, 13) * height * (kind === "dust" ? 0.85 : 0.15),
        opacity: progress.interpolate({ inputRange: [0, 0.15, 0.75, 1], outputRange: [0, 1, 0.9, 0] }),
        transform: [
          { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, spec.travelY] }) },
          { translateX: progress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, sway, sway * 0.4 + spec.driftX] }) },
          { scale: kind === "zzz" ? progress.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.5] }) : 1 },
        ],
      }}
    >
      {spec.render(index)}
    </Animated.View>
  );
}

interface Props {
  kind: ParticleKind;
  /** Size of the area the particles are scattered over. */
  width: number;
  height: number;
  animated?: boolean;
  style?: ViewStyle;
}

/** A small looping particle effect: dust, steam, leaves, music notes, bubbles, sleepy z's, sparkles or rain. */
export const Particles = memo(function Particles({ kind, width, height, animated = true, style }: Props) {
  return (
    <View pointerEvents="none" style={[{ position: "absolute", width, height }, style]}>
      {Array.from({ length: SPECS[kind].count }, (_, i) => (
        <Particle key={i} kind={kind} index={i} width={width} height={height} animated={animated} />
      ))}
    </View>
  );
});
