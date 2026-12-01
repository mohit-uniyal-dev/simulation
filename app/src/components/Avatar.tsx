import { useEffect, useRef } from "react";
import { Animated, Easing, Platform, StyleSheet, View } from "react-native";
import type { Avatar as AvatarData } from "@sim/shared";
import { BODY, HAIR_COLOR, OUTFIT, SKIN } from "../options";
import type { Pose } from "../scenes";

interface Props {
  avatar: AvatarData;
  pose?: Pose;
  /** Height of the standing figure in pixels. */
  size?: number;
  animated?: boolean;
}

const useNative = Platform.OS !== "web";

/** A character drawn from stacked layers: legs, body, head, hair and an accessory. */
export function Avatar({ avatar, pose = "standing", size = 120, animated = true }: Props) {
  const beat = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!animated) return;
    const duration = pose === "exercising" ? 320 : pose === "walking" ? 420 : pose === "sleeping" ? 2200 : 1700;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(beat, { toValue: 1, duration, easing: Easing.inOut(Easing.quad), useNativeDriver: useNative }),
        Animated.timing(beat, { toValue: 0, duration, easing: Easing.inOut(Easing.quad), useNativeDriver: useNative }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [animated, beat, pose]);

  const u = size / 120;
  const skin = SKIN[avatar.skin] ?? SKIN.tan!;
  const hair = HAIR_COLOR[avatar.hairColor] ?? HAIR_COLOR.black!;
  const outfit = OUTFIT[avatar.outfit] ?? OUTFIT.casual!;
  const width = 44 * u * (BODY[avatar.body] ?? 1);
  const head = 36 * u;
  const sitting = pose === "sitting";
  const legHeight = (sitting ? 14 : 34) * u;

  const lift = pose === "exercising" ? -10 * u : pose === "walking" ? -4 * u : -1.5 * u;
  const transform =
    pose === "sleeping"
      ? [{ rotate: "-90deg" }, { scale: beat.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] }) }]
      : [{ translateY: beat.interpolate({ inputRange: [0, 1], outputRange: [0, lift] }) }];

  return (
    <Animated.View style={{ alignItems: "center", transform }}>
      {/* Head */}
      <View style={{ width: head, height: head, zIndex: 2 }}>
        {avatar.hair === "long" && (
          <View style={[styles.abs, { top: head * 0.2, left: -head * 0.07, width: head * 1.14, height: head * 1.1, backgroundColor: hair, borderRadius: head * 0.35 }]} />
        )}
        {avatar.hair === "bun" && (
          <View style={[styles.abs, { top: -head * 0.28, left: head * 0.3, width: head * 0.4, height: head * 0.4, backgroundColor: hair, borderRadius: head }]} />
        )}
        <View style={{ width: head, height: head, borderRadius: head / 2, backgroundColor: skin }} />
        {avatar.hair !== "bald" && (
          <View
            style={[
              styles.abs,
              {
                top: -head * 0.06,
                left: -head * 0.04,
                width: head * 1.08,
                height: head * (avatar.hair === "bob" ? 0.62 : 0.46),
                backgroundColor: hair,
                borderTopLeftRadius: head * 0.55,
                borderTopRightRadius: head * 0.55,
                borderBottomLeftRadius: avatar.hair === "bob" ? head * 0.2 : head * 0.08,
                borderBottomRightRadius: avatar.hair === "bob" ? head * 0.2 : head * 0.08,
              },
            ]}
          />
        )}
        {/* Face */}
        {pose === "sleeping" ? (
          <>
            <View style={[styles.abs, { top: head * 0.58, left: head * 0.22, width: head * 0.16, height: 2 * u, backgroundColor: "#2B2A33" }]} />
            <View style={[styles.abs, { top: head * 0.58, left: head * 0.62, width: head * 0.16, height: 2 * u, backgroundColor: "#2B2A33" }]} />
          </>
        ) : (
          <>
            <View style={[styles.abs, styles.eye, { top: head * 0.52, left: head * 0.26, width: 4 * u, height: 4 * u }]} />
            <View style={[styles.abs, styles.eye, { top: head * 0.52, left: head * 0.64, width: 4 * u, height: 4 * u }]} />
          </>
        )}
        <View style={[styles.abs, { top: head * 0.74, left: head * 0.4, width: head * 0.2, height: 2 * u, borderRadius: u, backgroundColor: "#00000055" }]} />
        {avatar.accessory === "glasses" && (
          <View style={[styles.abs, { top: head * 0.45, left: head * 0.14, width: head * 0.72, height: head * 0.2, borderWidth: 1.5 * u, borderColor: "#2B2A33", borderRadius: head * 0.1 }]} />
        )}
        {avatar.accessory === "hat" && (
          <>
            <View style={[styles.abs, { top: -head * 0.2, left: head * 0.1, width: head * 0.8, height: head * 0.34, backgroundColor: "#C8453B", borderTopLeftRadius: head * 0.3, borderTopRightRadius: head * 0.3 }]} />
            <View style={[styles.abs, { top: head * 0.1, left: -head * 0.12, width: head * 1.24, height: head * 0.09, backgroundColor: "#A6362E", borderRadius: head * 0.05 }]} />
          </>
        )}
      </View>

      {/* Body */}
      <View style={{ marginTop: -4 * u, alignItems: "center" }}>
        <View style={{ width, height: 44 * u, backgroundColor: outfit.top, borderTopLeftRadius: 16 * u, borderTopRightRadius: 16 * u, borderBottomLeftRadius: 6 * u, borderBottomRightRadius: 6 * u }} />
        {avatar.accessory === "scarf" && (
          <View style={[styles.abs, { top: 0, width: width * 0.8, height: 9 * u, backgroundColor: "#E0A030", borderRadius: 5 * u }]} />
        )}
        {/* Arms */}
        <View style={[styles.abs, { top: 4 * u, left: -7 * u, width: 9 * u, height: 34 * u, backgroundColor: outfit.top, borderRadius: 5 * u }]} />
        <View style={[styles.abs, { top: 4 * u, right: -7 * u, width: 9 * u, height: 34 * u, backgroundColor: outfit.top, borderRadius: 5 * u }]} />
      </View>

      {/* Legs */}
      <View style={{ flexDirection: "row", gap: 4 * u }}>
        <View style={{ width: width * 0.4, height: legHeight, backgroundColor: outfit.bottom, borderBottomLeftRadius: 6 * u, borderBottomRightRadius: 6 * u }} />
        <View style={{ width: width * 0.4, height: legHeight, backgroundColor: outfit.bottom, borderBottomLeftRadius: 6 * u, borderBottomRightRadius: 6 * u }} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  abs: { position: "absolute" },
  eye: { backgroundColor: "#2B2A33", borderRadius: 4 },
});
