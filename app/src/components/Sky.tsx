import { memo } from "react";
import { Animated, StyleSheet, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { scatter, useCycle, usePulse } from "../anim";
import { skyAt } from "../sky";

interface Props {
  minuteOfDay: number;
  width: number;
  height: number;
  /** Small version for windows: fewer bands, clouds and stars. */
  compact?: boolean;
  /** Clouds move faster when the character is on the move. */
  moving?: boolean;
  animated?: boolean;
}

function Cloud({ index, width, height, moving, animated, scale }: { index: number; width: number; height: number; moving: boolean; animated: boolean; scale: number }) {
  const duration = (moving ? 14000 : 52000) * (0.8 + scatter(index, 1) * 0.6);
  const progress = useCycle(duration, scatter(index, 2), animated);
  const w = (60 + scatter(index, 3) * 40) * scale;
  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [-w, width + w] });
  return (
    <Animated.View
      style={{ position: "absolute", top: height * (0.1 + scatter(index, 4) * 0.4), left: 0, opacity: 0.9, transform: [{ translateX }] }}
    >
      <View style={{ width: w, height: w * 0.3, borderRadius: w * 0.15, backgroundColor: "#FFFFFF" }} />
      <View style={{ position: "absolute", left: w * 0.18, top: -w * 0.16, width: w * 0.36, height: w * 0.36, borderRadius: w * 0.18, backgroundColor: "#FFFFFF" }} />
      <View style={{ position: "absolute", left: w * 0.46, top: -w * 0.1, width: w * 0.3, height: w * 0.3, borderRadius: w * 0.15, backgroundColor: "#FFFFFF" }} />
    </Animated.View>
  );
}

function Star({ index, width, height, animated }: { index: number; width: number; height: number; animated: boolean }) {
  const twinkle = usePulse(900 + scatter(index, 5) * 1600, animated);
  const size = 1.5 + scatter(index, 6) * 2.5;
  return (
    <Animated.View
      style={{
        position: "absolute",
        left: scatter(index, 7) * width,
        top: scatter(index, 8) * height * 0.75,
        width: size,
        height: size,
        borderRadius: size,
        backgroundColor: "#FFFFFF",
        opacity: twinkle.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }),
      }}
    />
  );
}

/** The sky for a moment of the day: a banded gradient, a sun or moon, drifting clouds and twinkling stars. */
export const Sky = memo(function Sky({ minuteOfDay, width, height, compact, moving = false, animated = true }: Props) {
  // Quantised to 10 game minutes so the gradient is not recomputed every second.
  const sky = skyAt(Math.floor(minuteOfDay / 10) * 10, compact ? 6 : 18);
  const cloudCount = compact ? 1 : 4;
  const starCount = compact ? 5 : 26;
  const body = compact ? 16 : 44;
  const cloudOpacity = 1 - sky.darkness * 1.5;
  const isSun = sky.body.kind === "sun";

  return (
    <View style={[styles.sky, { width, height }]} pointerEvents="none">
      {sky.bands.map((color, i) => (
        <View key={i} style={{ flex: 1, backgroundColor: color }} />
      ))}
      {sky.stars > 0 && (
        <View style={[styles.fill, { opacity: sky.stars }]}>
          {Array.from({ length: starCount }, (_, i) => (
            <Star key={i} index={i} width={width} height={height} animated={animated} />
          ))}
        </View>
      )}
      <View
        style={{ position: "absolute", left: (sky.body.x / 100) * width - body, top: (sky.body.y / 100) * height - body, width: body * 2, height: body * 2 }}
      >
        <Svg width="100%" height="100%" viewBox="0 0 100 100">
          {isSun ? (
            <>
              <Circle cx="50" cy="50" r="46" fill="#FFE9A8" opacity={0.25} />
              <Circle cx="50" cy="50" r="34" fill="#FFE08A" opacity={0.45} />
              <Circle cx="50" cy="50" r="24" fill="#FFD25F" />
            </>
          ) : (
            <>
              <Circle cx="50" cy="50" r="40" fill="#FFFFFF" opacity={0.12} />
              <Path d="M60 26a26 26 0 1 0 14 40 21 21 0 0 1-14-40z" fill="#FBF3D6" />
            </>
          )}
        </Svg>
      </View>
      {cloudOpacity > 0.05 && (
        <View style={[styles.fill, { opacity: cloudOpacity }]}>
          {Array.from({ length: cloudCount }, (_, i) => (
            <Cloud key={i} index={i} width={width} height={height} moving={moving} animated={animated} scale={compact ? 0.35 : 1} />
          ))}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  sky: { overflow: "hidden" },
  fill: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
});
