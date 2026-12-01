import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import type { Avatar as AvatarData } from "@sim/shared";
import { NATIVE, usePulse } from "../anim";
import { BODY, HAIR_COLOR, OUTFIT, SKIN } from "../options";
import type { Pose } from "../scenes";

interface Props {
  avatar: AvatarData;
  pose?: Pose;
  /** Height of the standing figure in pixels. */
  size?: number;
  animated?: boolean;
}

/** Time for one direction of the limb swing, per pose. */
const LIMB_MS: Record<Pose, number> = {
  standing: 1600,
  sitting: 1600,
  working: 190,
  eating: 520,
  sleeping: 2200,
  walking: 380,
  exercising: 300,
};

/** Eyes close briefly every few seconds. */
function useBlink(active: boolean): Animated.Value {
  const blink = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!active) return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const schedule = () => {
      timer = setTimeout(
        () => {
          Animated.sequence([
            Animated.timing(blink, { toValue: 1, duration: 70, easing: Easing.linear, useNativeDriver: NATIVE }),
            Animated.timing(blink, { toValue: 0, duration: 110, easing: Easing.linear, useNativeDriver: NATIVE }),
          ]).start(() => {
            if (!stopped) schedule();
          });
        },
        2200 + Math.random() * 2800,
      );
    };
    schedule();
    return () => {
      stopped = true;
      clearTimeout(timer);
      blink.stopAnimation();
    };
  }, [active, blink]);
  return blink;
}

/**
 * A character drawn from stacked layers: legs, torso, arms, head, hair and an accessory.
 * It always breathes and blinks; the pose adds its own motion (typing, eating, stepping, bouncing).
 */
export function Avatar({ avatar, pose = "standing", size = 120, animated = true }: Props) {
  const breath = usePulse(1900, animated);
  const limb = usePulse(LIMB_MS[pose], animated);
  const blink = useBlink(animated && pose !== "sleeping");

  const u = size / 120;
  const skin = SKIN[avatar.skin] ?? SKIN.tan!;
  const hair = HAIR_COLOR[avatar.hairColor] ?? HAIR_COLOR.black!;
  const outfit = OUTFIT[avatar.outfit] ?? OUTFIT.casual!;
  const width = 44 * u * (BODY[avatar.body] ?? 1);
  const head = 36 * u;
  const seated = pose === "sitting" || pose === "working" || pose === "eating";
  const legHeight = (seated ? 14 : 34) * u;
  const moving = pose === "walking" || pose === "exercising";

  const swing = (from: number, to: number) => limb.interpolate({ inputRange: [0, 1], outputRange: [from * u, to * u] });

  // Whole-body motion: a bounce when moving, otherwise a slow rise and fall with the breath.
  const rootTransform =
    pose === "sleeping"
      ? [{ rotate: "-90deg" }, { scale: breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] }) }]
      : [{ translateY: moving ? swing(0, pose === "exercising" ? -11 : -4) : breath.interpolate({ inputRange: [0, 1], outputRange: [0, -1.5 * u] }) }];

  // Arms: typing alternates quickly, eating lifts one hand, walking swings, exercising pumps both.
  const leftArm =
    pose === "working" ? swing(0, -3) : pose === "walking" ? swing(-4, 4) : pose === "exercising" ? swing(0, -14) : 0;
  const rightArm =
    pose === "working" ? swing(-3, 0) : pose === "walking" ? swing(4, -4) : pose === "exercising" ? swing(0, -14) : pose === "eating" ? swing(0, -12) : 0;
  const leftLeg = moving ? swing(0, -5) : 0;
  const rightLeg = moving ? swing(-5, 0) : 0;
  const headNod = pose === "working" || pose === "eating" ? [{ translateY: swing(0, 1.2) }] : [];
  const eyeScale = blink.interpolate({ inputRange: [0, 1], outputRange: [1, 0.1] });

  const arm = { position: "absolute" as const, top: 4 * u, width: 9 * u, height: 34 * u, backgroundColor: outfit.top, borderRadius: 5 * u };
  const leg = { width: width * 0.4, height: legHeight, backgroundColor: outfit.bottom, borderBottomLeftRadius: 6 * u, borderBottomRightRadius: 6 * u };

  return (
    <Animated.View style={{ alignItems: "center", transform: rootTransform }}>
      {/* Head */}
      <Animated.View style={{ width: head, height: head, zIndex: 2, transform: headNod }}>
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
            <Animated.View style={[styles.abs, styles.eye, { top: head * 0.52, left: head * 0.26, width: 4 * u, height: 4 * u, transform: [{ scaleY: eyeScale }] }]} />
            <Animated.View style={[styles.abs, styles.eye, { top: head * 0.52, left: head * 0.64, width: 4 * u, height: 4 * u, transform: [{ scaleY: eyeScale }] }]} />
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
      </Animated.View>

      {/* Torso and arms */}
      <View style={{ marginTop: -4 * u, alignItems: "center" }}>
        <Animated.View style={[arm, { left: -7 * u, transform: [{ translateY: leftArm }] }]} />
        <Animated.View style={[arm, { right: -7 * u, transform: [{ translateY: rightArm }] }]} />
        <Animated.View
          style={{
            width,
            height: 44 * u,
            backgroundColor: outfit.top,
            borderTopLeftRadius: 16 * u,
            borderTopRightRadius: 16 * u,
            borderBottomLeftRadius: 6 * u,
            borderBottomRightRadius: 6 * u,
            transform: [{ scaleX: breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.035] }) }],
          }}
        />
        {avatar.accessory === "scarf" && (
          <View style={[styles.abs, { top: 0, width: width * 0.8, height: 9 * u, backgroundColor: "#E0A030", borderRadius: 5 * u }]} />
        )}
      </View>

      {/* Legs */}
      <View style={{ flexDirection: "row", gap: 4 * u }}>
        <Animated.View style={[leg, { transform: [{ translateY: leftLeg }] }]} />
        <Animated.View style={[leg, { transform: [{ translateY: rightLeg }] }]} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  abs: { position: "absolute" },
  eye: { backgroundColor: "#2B2A33", borderRadius: 4 },
});
