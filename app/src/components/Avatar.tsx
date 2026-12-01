import { useEffect, useState } from "react";
import { Animated, View } from "react-native";
import Svg, { Circle, Ellipse, Path, Rect } from "react-native-svg";
import type { Avatar as AvatarData, StatusEffectKind } from "@sim/shared";
import { usePulse } from "../anim";
import { BODY, HAIR_COLOR, OUTFIT, SKIN } from "../options";
import type { Pose } from "../scenes";

interface Props {
  avatar: AvatarData;
  pose?: Pose;
  /** Height of the standing figure in pixels. */
  size?: number;
  animated?: boolean;
  /** A status effect changes the face, the posture and what they wear on it. */
  effect?: StatusEffectKind | null;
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

const INK = "#2A2740";

const mix = (hex: string, toward: string, t: number) => {
  const p = (h: string, i: number) => parseInt(h.slice(i, i + 2), 16);
  const c = [1, 3, 5].map((i) => Math.round(p(hex, i) + (p(toward, i) - p(hex, i)) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
};
const shade = (hex: string, t = 0.22) => mix(hex, "#1A1530", t);

/** Eyes close briefly every few seconds. */
function useBlink(active: boolean): boolean {
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    if (!active) return;
    let open: ReturnType<typeof setTimeout>;
    let next: ReturnType<typeof setTimeout>;
    const schedule = () => {
      next = setTimeout(
        () => {
          setClosed(true);
          open = setTimeout(() => {
            setClosed(false);
            schedule();
          }, 130);
        },
        2200 + Math.random() * 2800,
      );
    };
    schedule();
    return () => {
      clearTimeout(open);
      clearTimeout(next);
    };
  }, [active]);
  return closed;
}

/**
 * A character drawn as layered vector parts on a 120 x 200 grid: legs, torso, arms and head.
 * Each part is its own small drawing so it can move independently. It always breathes and
 * blinks; the pose adds its own motion, and a status effect changes how it looks and holds itself.
 */
export function Avatar({ avatar, pose = "standing", size = 160, animated = true, effect = null }: Props) {
  const breath = usePulse(effect === "bandaged" || effect === "exhausted" ? 2600 : 1900, animated);
  const limb = usePulse(LIMB_MS[pose], animated);
  const blinking = useBlink(animated && pose !== "sleeping");

  const u = size / 200;
  const skin = SKIN[avatar.skin] ?? SKIN.tan!;
  const hair = HAIR_COLOR[avatar.hairColor] ?? HAIR_COLOR.black!;
  const base = OUTFIT[avatar.outfit] ?? OUTFIT.casual!;
  const grey = effect === "heartbroken" ? 0.5 : 0;
  const outfit = {
    top: grey ? mix(base.top, "#8E8CA3", grey) : base.top,
    bottom: grey ? mix(base.bottom, "#6F6D85", grey) : base.bottom,
    trim: grey ? mix(base.trim, "#7C7A92", grey) : base.trim,
  };
  const build = BODY[avatar.body] ?? 1;
  const seated = pose === "sitting" || pose === "working" || pose === "eating";
  const sleeping = pose === "sleeping";
  const moving = pose === "walking" || pose === "exercising";
  const legLen = seated ? 30 : 58;
  const height = 126 + legLen + 12;
  const sling = effect === "bandaged";
  const droop = effect === "exhausted" ? 4 : effect === "heartbroken" ? 2 : 0;

  const swing = (from: number, to: number) => limb.interpolate({ inputRange: [0, 1], outputRange: [from * u, to * u] });
  const still = effect === "bandaged" || effect === "exhausted";

  // Whole body: a bounce when moving, otherwise a slow rise and fall with the breath.
  const rootTransform = sleeping
    ? [{ rotate: "-90deg" }, { scale: breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] }) }]
    : [
        {
          translateY: moving
            ? swing(0, pose === "exercising" ? -14 : -5)
            : effect === "inspired"
              ? breath.interpolate({ inputRange: [0, 1], outputRange: [0, -6 * u] })
              : breath.interpolate({ inputRange: [0, 1], outputRange: [droop * u, (droop - 2) * u] }),
        },
        { rotate: effect === "exhausted" ? "3deg" : "0deg" },
      ];

  const leftArm = sling
    ? 0
    : pose === "working"
      ? swing(0, -4)
      : pose === "walking"
        ? swing(-5, 5)
        : pose === "exercising"
          ? swing(0, -18)
          : droop * u;
  const rightArm =
    pose === "working"
      ? swing(-4, 0)
      : pose === "walking"
        ? swing(5, -5)
        : pose === "exercising"
          ? swing(0, -18)
          : pose === "eating"
            ? swing(0, -16)
            : droop * u;
  const leftLeg = moving ? swing(0, -6) : 0;
  const rightLeg = moving ? swing(-6, 0) : 0;
  const headTransform = [
    { translateY: pose === "working" || pose === "eating" ? swing(0, 1.6) : still || effect === "heartbroken" ? droop * u : 0 },
    { rotate: effect === "heartbroken" ? "7deg" : effect === "exhausted" ? "4deg" : "0deg" },
  ];

  const part = (x: number, y: number, w: number, h: number) =>
    ({ position: "absolute" as const, left: x * u, top: y * u, width: w * u, height: h * u });
  const torsoW = 64 * build;
  const torsoX = 60 - torsoW / 2;
  const armX = torsoX - 9;

  // --- face pieces, on the head's 84 x 84 grid ---
  const eyes = () => {
    if (sleeping || blinking) {
      return (
        <>
          <Path d="M26 47q5 4 10 0M48 47q5 4 10 0" stroke={INK} strokeWidth={2.4} strokeLinecap="round" fill="none" />
        </>
      );
    }
    const r = effect === "inspired" ? 5.2 : 4.2;
    return (
      <>
        <Circle cx="31" cy="46" r={r} fill={INK} />
        <Circle cx="53" cy="46" r={r} fill={INK} />
        <Circle cx="32.600" cy="44.400" r={effect === "inspired" ? 2 : 1.400} fill="#FFFFFF" />
        <Circle cx="54.600" cy="44.400" r={effect === "inspired" ? 2 : 1.400} fill="#FFFFFF" />
        {effect === "exhausted" && (
          <>
            <Path d="M25 44.500h12v-5H25zM47 44.500h12v-5H47z" fill={skin} />
            <Path d="M25 45h12M47 45h12" stroke={shade(skin, 0.35)} strokeWidth={1.600} strokeLinecap="round" />
            <Path d="M26 53q5 3 10 0M48 53q5 3 10 0" stroke={shade(skin, 0.3)} strokeWidth={2} strokeLinecap="round" fill="none" />
          </>
        )}
        {effect === "bandaged" && <Path d="M25 40l10 3M59 40l-10 3" stroke={INK} strokeWidth={2} strokeLinecap="round" />}
      </>
    );
  };

  const mouth = () => {
    if (sleeping) return <Ellipse cx="42" cy="61" rx="3" ry="2.200" fill={shade(skin, 0.45)} />;
    if (effect === "heartbroken") return <Path d="M35 64q7-6 14 0" stroke={INK} strokeWidth={2.400} strokeLinecap="round" fill="none" />;
    if (effect === "exhausted") return <Path d="M36 62h12" stroke={INK} strokeWidth={2.400} strokeLinecap="round" />;
    if (effect === "bandaged") return <Path d="M35 62l4-2.500 3.500 2.500 3.500-2.500 4 2.500" stroke={INK} strokeWidth={2.200} strokeLinecap="round" strokeLinejoin="round" fill="none" />;
    if (effect === "inspired") return <Path d="M33 58q9 11 18 0z" fill={INK} />;
    return <Path d="M35 59q7 6 14 0" stroke={INK} strokeWidth={2.400} strokeLinecap="round" fill="none" />;
  };

  const hairBack = avatar.hair === "long" && <Rect x="8" y="22" width="68" height="62" rx="26" fill={hair} />;
  const hairFront = () => {
    if (avatar.hair === "bald") return null;
    return (
      <>
        {avatar.hair === "bun" && <Circle cx="42" cy="9" r="10" fill={hair} />}
        <Path d="M11 44a31 31 0 0 1 62 0c-6-12-16-17-31-17S17 32 11 44z" fill={hair} />
        <Path d="M22 30c8-8 30-10 42 2-12-5-28-5-42-2z" fill={mix(hair, "#FFFFFF", 0.14)} />
        {(avatar.hair === "bob" || avatar.hair === "long") && (
          <>
            <Rect x="9" y="36" width="11" height={avatar.hair === "bob" ? 30 : 40} rx="5.500" fill={hair} />
            <Rect x="64" y="36" width="11" height={avatar.hair === "bob" ? 30 : 40} rx="5.500" fill={hair} />
          </>
        )}
      </>
    );
  };

  return (
    <Animated.View style={{ width: 120 * u, height: height * u, transform: rootTransform }}>
      {/* Legs */}
      {[
        { x: 60 - 25 * build, move: leftLeg },
        { x: 60 + 1 * build, move: rightLeg },
      ].map((leg, i) => (
        <Animated.View key={i} style={[part(leg.x, 124, 26, legLen + 14), { transform: [{ translateY: leg.move }] }]}>
          <Svg width="100%" height="100%" viewBox={`0 0 26 ${legLen + 14}`}>
            <Rect x="2" y="0" width="22" height={legLen + 4} rx="8" fill={outfit.bottom} />
            <Rect x="2" y="0" width="7" height={legLen + 4} rx="3.500" fill={shade(outfit.bottom, 0.18)} opacity={0.5} />
            <Rect x="0" y={legLen} width="26" height="13" rx="6.500" fill={INK} />
            <Rect x="3" y={legLen + 2} width="12" height="3" rx="1.500" fill="#FFFFFF" opacity={0.25} />
          </Svg>
        </Animated.View>
      ))}

      {/* Left arm (behind the torso when in a sling) */}
      {!sling && (
        <Animated.View style={[part(armX, 76, 16, 58), { transform: [{ translateY: leftArm }] }]}>
          <Svg width="100%" height="100%" viewBox="0 0 16 58">
            <Rect x="1" y="0" width="14" height="46" rx="7" fill={outfit.top} />
            <Rect x="1" y="0" width="14" height="46" rx="7" fill={shade(outfit.top, 0.2)} opacity={0.35} />
            <Circle cx="8" cy="49" r="7" fill={skin} />
          </Svg>
        </Animated.View>
      )}
      {/* Right arm */}
      <Animated.View style={[part(torsoX + torsoW - 7, 76, 16, 58), { transform: [{ translateY: rightArm }] }]}>
        <Svg width="100%" height="100%" viewBox="0 0 16 58">
          <Rect x="1" y="0" width="14" height="46" rx="7" fill={outfit.top} />
          <Circle cx="8" cy="49" r="7" fill={skin} />
        </Svg>
      </Animated.View>

      {/* Torso */}
      <Animated.View
        style={[
          part(torsoX, 64, torsoW, 70),
          { transform: [{ scaleX: breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.035] }) }] },
        ]}
      >
        <Svg width="100%" height="100%" viewBox="0 0 64 70" preserveAspectRatio="none">
          <Rect x="24" y="0" width="16" height="16" rx="6" fill={shade(skin, 0.12)} />
          <Path d="M4 28A20 20 0 0 1 24 8h16a20 20 0 0 1 20 20v34a8 8 0 0 1-8 8H12a8 8 0 0 1-8-8z" fill={outfit.top} />
          <Path d="M4 28A20 20 0 0 1 24 8h4c-10 6-14 14-14 26v36h-2a8 8 0 0 1-8-8z" fill={shade(outfit.top, 0.2)} opacity={0.3} />
          <Path d="M24 8l8 10 8-10" stroke={outfit.trim} strokeWidth={3} fill={shade(skin, 0.12)} strokeLinejoin="round" />
          <Rect x="4" y="60" width="56" height="5" fill={outfit.trim} opacity={0.7} />
          {avatar.accessory === "scarf" && <Path d="M18 10h28v8H18zM38 16l6 22h-8l-2-22z" fill="#E0A030" />}
          {sling && (
            <>
              <Path d="M54 14 8 40l10 16h30z" fill="#F4F1EA" />
              <Path d="M54 14 8 40" stroke="#D8D2C4" strokeWidth={2} />
              <Circle cx="14" cy="44" r="7" fill={skin} />
            </>
          )}
        </Svg>
      </Animated.View>

      {/* Head */}
      <Animated.View style={[part(18, 0, 84, 84), { transform: headTransform }]}>
        <Svg width="100%" height="100%" viewBox="0 0 84 84">
          {hairBack}
          <Circle cx="12" cy="47" r="6" fill={shade(skin, 0.1)} />
          <Circle cx="72" cy="47" r="6" fill={shade(skin, 0.1)} />
          <Circle cx="42" cy="44" r="30" fill={skin} />
          <Path d="M42 14a30 30 0 0 0 0 60 34 34 0 0 1 0-60z" fill={shade(skin, 0.14)} opacity={0.35} />
          <Circle cx="24" cy="56" r="5" fill="#E86A6A" opacity={effect === "exhausted" || effect === "heartbroken" ? 0 : 0.28} />
          <Circle cx="60" cy="56" r="5" fill="#E86A6A" opacity={effect === "exhausted" || effect === "heartbroken" ? 0 : 0.28} />
          {hairFront()}
          {eyes()}
          {mouth()}
          {effect === "heartbroken" && <Path d="M29 52c3 4 4 6 4 8a4 4 0 0 1-8 0c0-2 1-4 4-8z" fill="#5DB7E8" />}
          {avatar.accessory === "glasses" && (
            <>
              <Circle cx="31" cy="46" r="8.500" stroke={INK} strokeWidth={2.200} fill="#FFFFFF" fillOpacity={0.12} />
              <Circle cx="53" cy="46" r="8.500" stroke={INK} strokeWidth={2.200} fill="#FFFFFF" fillOpacity={0.12} />
              <Path d="M39.500 46h5" stroke={INK} strokeWidth={2.200} />
            </>
          )}
          {avatar.accessory === "hat" && (
            <>
              <Path d="M14 30a28 28 0 0 1 56 0z" fill="#D8483F" />
              <Rect x="6" y="28" width="72" height="7" rx="3.500" fill="#B4362F" />
            </>
          )}
          {effect === "bandaged" && (
            <>
              <Path d="M11 30 73 22v9L12 39z" fill="#F7F4EC" />
              <Path d="M11 30 73 22" stroke="#D8D2C4" strokeWidth={1.500} />
              <Path d="M56 25v7M52.500 28.500h7" stroke="#E5484D" strokeWidth={2.400} strokeLinecap="round" />
            </>
          )}
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

/** A small bust for cards and lists. */
export function AvatarBust({ avatar, size = 44 }: { avatar: AvatarData; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden", alignItems: "center", backgroundColor: "#E6E8F3" }}>
      <View style={{ marginTop: size * 0.08 }}>
        <Avatar avatar={avatar} size={size * 2.3} animated={false} />
      </View>
    </View>
  );
}
