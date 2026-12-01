import { memo } from "react";
import { Animated, Text, View, type ViewStyle } from "react-native";
import { scatter, useCycle } from "../anim";

export type ParticleKind = "dust" | "steam" | "leaves" | "notes" | "bubbles" | "zzz";

interface Spec {
  count: number;
  durationMs: number;
  /** Vertical travel in pixels; negative rises, positive falls. */
  travelY: number;
  /** Sideways drift in pixels over one pass. */
  driftX: number;
  render: (index: number) => React.ReactNode;
}

const dot = (size: number, color: string, extra: ViewStyle = {}) => (
  <View style={[{ width: size, height: size, borderRadius: size, backgroundColor: color }, extra]} />
);

const SPECS: Record<ParticleKind, Spec> = {
  dust: { count: 8, durationMs: 9000, travelY: -46, driftX: 14, render: (i) => dot(2 + scatter(i, 9) * 2, "#FFFFFFB0") },
  steam: { count: 4, durationMs: 2600, travelY: -34, driftX: 6, render: (i) => dot(7 + scatter(i, 9) * 5, "#FFFFFF99") },
  leaves: { count: 5, durationMs: 7000, travelY: 120, driftX: 60, render: () => <Text style={{ fontSize: 13 }}>🍃</Text> },
  notes: { count: 4, durationMs: 4200, travelY: -60, driftX: 16, render: (i) => <Text style={{ fontSize: 15, color: "#FFE9A8" }}>{i % 2 ? "♪" : "♫"}</Text> },
  bubbles: { count: 6, durationMs: 4600, travelY: -70, driftX: 8, render: (i) => dot(6 + scatter(i, 9) * 6, "#FFFFFF40", { borderWidth: 1, borderColor: "#FFFFFFCC" }) },
  zzz: { count: 3, durationMs: 3000, travelY: -42, driftX: 26, render: () => <Text style={{ fontSize: 15, fontWeight: "800", color: "#FFFFFF" }}>z</Text> },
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
        top: falling ? -14 : height - 6 - scatter(index, 13) * height * (kind === "dust" ? 0.8 : 0.15),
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

/** A small looping particle effect: dust motes, steam, falling leaves, music notes, bubbles or sleepy z's. */
export const Particles = memo(function Particles({ kind, width, height, animated = true, style }: Props) {
  return (
    <View pointerEvents="none" style={[{ position: "absolute", width, height }, style]}>
      {Array.from({ length: SPECS[kind].count }, (_, i) => (
        <Particle key={i} kind={kind} index={i} width={width} height={height} animated={animated} />
      ))}
    </View>
  );
});
