import { useEffect, useState } from "react";
import { Animated, View } from "react-native";
import Svg, { Circle, Ellipse, Path, Rect } from "react-native-svg";
import { presentationOf, type Avatar as AvatarData, type StatusEffectKind, type WorkGear } from "@sim/shared";
import { usePulse } from "../anim";
import { BODY, HAIR_COLOR, OUTFIT, SKIN } from "../options";
import type { Pose } from "../scenes";

interface Props {
  avatar: AvatarData;
  /** The character's gender as stored. It picks one of three looks: silhouette, neckline and small details. */
  gender?: string | null;
  pose?: Pose;
  /** Height of the standing figure in pixels. */
  size?: number;
  animated?: boolean;
  /** A status effect changes the face, the posture and what they wear on it. */
  effect?: StatusEffectKind | null;
  /** What their work has them wearing or carrying right now. */
  gear?: WorkGear | null;
  /** Age in years. From 40 the temples grey and the clothes sober up; from 60 the hair is silver and there are reading glasses. */
  age?: number;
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

/** Reads "#RRGGBB" or "rgb(r,g,b)", so a mixed colour can be mixed again. */
const channels = (colour: string): number[] => {
  if (colour.startsWith("#")) return [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16));
  return (colour.match(/\d+/g) ?? ["0", "0", "0"]).slice(0, 3).map(Number);
};

const mix = (colour: string, toward: string, t: number) => {
  const a = channels(colour);
  const b = channels(toward);
  const c = a.map((v, i) => Math.round(v + (b[i]! - v) * t));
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
export function Avatar({ avatar, gender, pose = "standing", size = 160, animated = true, effect = null, gear = null, age = 0 }: Props) {
  const breath = usePulse(effect === "bandaged" || effect === "exhausted" ? 2600 : 1900, animated);
  const limb = usePulse(LIMB_MS[pose], animated);
  const blinking = useBlink(animated && pose !== "sleeping");

  const u = size / 200;
  const skin = SKIN[avatar.skin] ?? SKIN.tan!;
  const midlife = age >= 40;
  const elder = age >= 60;
  const SILVER = "#C7CAD6";
  const naturalHair = HAIR_COLOR[avatar.hairColor] ?? HAIR_COLOR.black!;
  const hair = elder ? mix(naturalHair, SILVER, 0.88) : naturalHair;
  const fresh = OUTFIT[avatar.outfit] ?? OUTFIT.casual!;
  // Clothes get a little more sober with the years.
  const sober = elder ? 0.24 : midlife ? 0.14 : 0;
  const base = sober ? { top: mix(fresh.top, "#4A4860", sober), bottom: mix(fresh.bottom, "#2E2C3E", sober), trim: mix(fresh.trim, "#4A4860", sober) } : fresh;
  const grey = effect === "heartbroken" ? 0.5 : 0;
  const outfit = {
    top: grey ? mix(base.top, "#8E8CA3", grey) : base.top,
    bottom: grey ? mix(base.bottom, "#6F6D85", grey) : base.bottom,
    trim: grey ? mix(base.trim, "#7C7A92", grey) : base.trim,
  };
  const look = presentationOf(gender);
  const build = (BODY[avatar.body] ?? 1) * { female: 0.9, male: 1.05, nonbinary: 0.98 }[look];
  const seated = pose === "sitting" || pose === "working" || pose === "eating";
  const sleeping = pose === "sleeping";
  const moving = pose === "walking" || pose === "exercising";
  const legLen = seated ? 30 : 58;
  const height = 126 + legLen + 12;
  const sling = effect === "bandaged";
  const coat = gear === "coat" || gear === "labcoat";
  const sleeve = coat ? "#F7F5EF" : outfit.top;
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

  const hairBack =
    avatar.hair === "long" ? (
      <Rect x="6" y="20" width="72" height="64" rx="26" fill={hair} />
    ) : avatar.hair === "ponytail" ? (
      <>
        <Path d="M62 18c18 2 22 30 10 60-1-16-6-32-16-44z" fill={hair} />
        <Rect x="62" y="20" width="9" height="6" rx="3" fill="#E4675C" />
      </>
    ) : avatar.hair === "wavy" ? (
      <Path d="M6 40c-5 10 2 14-1 22s6 12 12 8l50 0c6 4 15-1 12-8s4-12-1-22z" fill={hair} />
    ) : null;
  const hairFront = () => {
    if (avatar.hair === "bald") return null;
    return (
      <>
        {avatar.hair === "bun" && <Circle cx="42" cy="9" r="10" fill={hair} />}
        <Path d="M11 44a31 31 0 0 1 62 0c-6-12-16-17-31-17S17 32 11 44z" fill={hair} />
        <Path d="M22 30c8-8 30-10 42 2-12-5-28-5-42-2z" fill={mix(hair, "#FFFFFF", 0.14)} />
        {(avatar.hair === "bob" || avatar.hair === "long") && (
          <>
            <Rect x="9" y="36" width="11" height={avatar.hair === "bob" ? 30 : 46} rx="5.500" fill={hair} />
            <Rect x="64" y="36" width="11" height={avatar.hair === "bob" ? 30 : 46} rx="5.500" fill={hair} />
          </>
        )}
        {avatar.hair === "long" && <Path d="M11 44c3-14 14-22 31-22-12 5-20 12-22 24z" fill={mix(hair, "#FFFFFF", 0.1)} />}
        {avatar.hair === "short" && (
          <>
            {/* A side part: the fringe sweeps one way and the parting shows as a thin line. */}
            <Path d="M13 42c2-16 16-25 34-23 12 1 21 9 24 21-9-9-20-12-32-11-10 1-19 5-26 13z" fill={hair} />
            <Path d="M30 16c-2 6-2 10 0 15" stroke={mix(hair, "#FFFFFF", 0.3)} strokeWidth={1.800} strokeLinecap="round" fill="none" />
          </>
        )}
        {avatar.hair === "ponytail" && <Path d="M14 42c4-12 14-18 28-18s24 6 28 18c-8-8-18-11-28-11s-20 3-28 11z" fill={hair} />}
        {avatar.hair === "wavy" && (
          <>
            <Path d="M10 44c-3-12 6-24 20-26 16-3 34 2 44 26-8-6-12-6-16-12-6 6-14 4-20 2-8 6-18 4-28 10z" fill={hair} />
            <Path d="M8 42c-4 8 3 11 0 17s5 9 9 5c3-3 0-8 2-12s-1-7 0-12zM76 42c4 8-3 11 0 17s-5 9-9 5c-3-3 0-8-2-12s1-7 0-12z" fill={hair} />
          </>
        )}
      </>
    );
  };

  return (
    <Animated.View testID={`avatar-${look}`} accessibilityLabel={elder ? "silver-haired" : midlife ? "greying" : undefined} style={{ width: 120 * u, height: height * u, transform: rootTransform }}>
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

      {avatar.hair === "long" && !sleeping && (
        <View style={part(24, 50, 72, 58)}>
          <Svg width="100%" height="100%" viewBox="0 0 72 58">
            <Path d="M2 0h68c2 20 2 38-4 54-8 5-52 5-60 0C0 38 0 20 2 0z" fill={hair} />
          </Svg>
        </View>
      )}

      {gear === "backpack" && (
        <View style={part(torsoX - 5, 60, torsoW + 10, 56)}>
          <Svg width="100%" height="100%" viewBox="0 0 74 56" preserveAspectRatio="none">
            <Rect x="0" y="0" width="74" height="56" rx="16" fill="#D8483F" />
            <Rect x="0" y="0" width="74" height="56" rx="16" fill="#000000" opacity={0.12} />
          </Svg>
        </View>
      )}

      {/* Left arm (behind the torso when in a sling) */}
      {!sling && (
        <Animated.View style={[part(armX, 76, 16, 58), { transform: [{ translateY: leftArm }] }]}>
          <Svg width="100%" height="100%" viewBox="0 0 16 58">
            <Rect x="1" y="0" width="14" height="46" rx="7" fill={sleeve} />
            <Rect x="1" y="0" width="14" height="46" rx="7" fill={shade(sleeve, 0.2)} opacity={0.35} />
            <Circle cx="8" cy="49" r="7" fill={skin} />
          </Svg>
        </Animated.View>
      )}
      {/* Right arm */}
      <Animated.View style={[part(torsoX + torsoW - 7, 76, 16, 58), { transform: [{ translateY: rightArm }] }]}>
        <Svg width="100%" height="100%" viewBox="0 0 16 58">
          <Rect x="1" y="0" width="14" height="46" rx="7" fill={sleeve} />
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
          {look === "female" ? (
            <>
              {/* A tailored top: nipped at the waist, flared to a curved hem, with a scoop neck. */}
              <Path d="M5 28A19 19 0 0 1 24 8h16a19 19 0 0 1 19 20c0 9-5 12-5 20s8 9 8 16a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6c0-7 8-8 8-16S5 37 5 28z" fill={outfit.top} />
              <Path d="M5 28A19 19 0 0 1 24 8h3c-9 6-12 12-12 22 0 8 3 12 3 18s-6 12-6 22H8a6 6 0 0 1-6-6c0-7 8-8 8-16S5 37 5 28z" fill={shade(outfit.top, 0.2)} opacity={0.3} />
              <Path d="M22 8q10 15 20 0" stroke={outfit.trim} strokeWidth={3} fill={shade(skin, 0.12)} strokeLinejoin="round" />
              <Path d="M3 62q29 9 58 0" stroke={outfit.trim} strokeWidth={3.400} fill="none" strokeLinecap="round" />
              <Path d="M11 47q21 5 42 0" stroke={outfit.trim} strokeWidth={1.600} fill="none" opacity={0.6} />
              {(avatar.outfit === "kurta" || avatar.outfit === "festive") && (
                <>
                  <Path d="M32 20v30" stroke={outfit.trim} strokeWidth={2} strokeLinecap="round" />
                  {/* A dupatta worn across one shoulder. */}
                  <Path d="M42 8l14 6c2 6 2 12 0 18L26 70H12z" fill={mix(outfit.trim, "#FFFFFF", 0.25)} opacity={0.92} />
                  <Path d="M12 70l44-38" stroke={shade(outfit.trim, 0.2)} strokeWidth={1.600} opacity={0.6} />
                </>
              )}
            </>
          ) : look === "male" ? (
            <>
              {/* A structured shirt: square shoulders, a collar and a placket. */}
              <Path d="M2 26A18 18 0 0 1 20 8h24a18 18 0 0 1 18 18v38a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6z" fill={outfit.top} />
              <Path d="M2 26A18 18 0 0 1 20 8h5c-9 6-12 13-12 24v38H8a6 6 0 0 1-6-6z" fill={shade(outfit.top, 0.2)} opacity={0.3} />
              <Path d="M24 7h16l-8 9z" fill={shade(skin, 0.12)} />
              <Path d="M23 6l9 10-10 7zM41 6l-9 10 10 7z" fill={mix(outfit.top, "#FFFFFF", 0.45)} stroke={outfit.trim} strokeWidth={1.400} strokeLinejoin="round" />
              <Path d="M32 17v46" stroke={outfit.trim} strokeWidth={1.800} />
              <Circle cx="32" cy="28" r="1.500" fill={outfit.trim} />
              <Circle cx="32" cy="40" r="1.500" fill={outfit.trim} />
              <Circle cx="32" cy="52" r="1.500" fill={outfit.trim} />
              <Rect x="41" y="30" width="11" height="10" rx="1.500" fill="none" stroke={outfit.trim} strokeWidth={1.400} />
              <Rect x="2" y="61" width="60" height="5" fill={outfit.trim} opacity={0.7} />
            </>
          ) : (
            <>
              {/* An open hooded jacket over a tee. */}
              <Path d="M10 14q22-18 44 0l-6 8H16z" fill={shade(outfit.top, 0.28)} />
              <Path d="M4 28A20 20 0 0 1 24 8h16a20 20 0 0 1 20 20v34a8 8 0 0 1-8 8H12a8 8 0 0 1-8-8z" fill={outfit.top} />
              <Path d="M4 28A20 20 0 0 1 24 8h4c-10 6-14 14-14 26v36h-2a8 8 0 0 1-8-8z" fill={shade(outfit.top, 0.2)} opacity={0.3} />
              <Path d="M25 8h14l2 62H23z" fill={mix(outfit.top, "#FFFFFF", 0.62)} />
              <Path d="M24 8l8 9 8-9" stroke={mix(outfit.top, "#FFFFFF", 0.3)} strokeWidth={2.600} fill={shade(skin, 0.12)} strokeLinejoin="round" />
              <Path d="M25 12l-2 58M39 12l2 58" stroke={outfit.trim} strokeWidth={2.200} />
              <Path d="M27 20v10M37 20v10" stroke="#FFFFFF" strokeWidth={1.600} strokeLinecap="round" opacity={0.85} />
              <Path d="M8 50h13M43 50h13" stroke={outfit.trim} strokeWidth={2} strokeLinecap="round" />
              <Rect x="4" y="63" width="19" height="7" rx="3" fill={outfit.trim} opacity={0.75} />
              <Rect x="41" y="63" width="19" height="7" rx="3" fill={outfit.trim} opacity={0.75} />
            </>
          )}
          {avatar.accessory === "scarf" && <Path d="M18 10h28v8H18zM38 16l6 22h-8l-2-22z" fill="#E0A030" />}
          {coat && (
            <>
              <Path d="M4 28A20 20 0 0 1 24 8l5 14v48H12a8 8 0 0 1-8-8z" fill="#F7F5EF" />
              <Path d="M60 28A20 20 0 0 0 40 8l-5 14v48h17a8 8 0 0 0 8-8z" fill="#F7F5EF" />
              <Path d="M24 8l5 14v48M40 8l-5 14v48" stroke="#D5D0C4" strokeWidth={1.600} fill="none" />
              <Rect x="42" y="44" width="12" height="12" rx="2" fill="none" stroke="#D5D0C4" strokeWidth={1.600} />
              {gear === "labcoat" && <Path d="M45 38v9M49 39v8" stroke="#1C9AA0" strokeWidth={2.400} strokeLinecap="round" />}
              {gear === "coat" && (
                <>
                  <Path d="M22 12c-4 16 2 26 10 26s14-10 10-26" stroke="#3B3A78" strokeWidth={2.600} fill="none" strokeLinecap="round" />
                  <Circle cx="32" cy="40" r="4.500" fill="#9AA3B5" stroke="#3B3A78" strokeWidth={2} />
                </>
              )}
            </>
          )}
          {gear === "backpack" && (
            <>
              <Rect x="11" y="9" width="7" height="54" rx="3" fill="#D8483F" />
              <Rect x="46" y="9" width="7" height="54" rx="3" fill="#D8483F" />
              <Rect x="11" y="34" width="7" height="4" fill="#F7F5EF" opacity={0.7} />
              <Rect x="46" y="34" width="7" height="4" fill="#F7F5EF" opacity={0.7} />
            </>
          )}
          {gear === "lanyard" && (
            <>
              <Path d="M23 10 32 40 41 10" stroke="#1C9AA0" strokeWidth={2.600} fill="none" strokeLinejoin="round" />
              <Rect x="25" y="39" width="14" height="17" rx="2.500" fill="#F7F5EF" stroke="#D5D0C4" strokeWidth={1} />
              <Circle cx="32" cy="45" r="3" fill="#9AA3B5" />
              <Path d="M28 52h8" stroke="#9AA3B5" strokeWidth={1.800} strokeLinecap="round" />
            </>
          )}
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
          {midlife && !elder && avatar.hair !== "bald" && (
            <Path d="M11 42c1-7 4-12 9-15-3 6-4 10-4 16zM73 42c-1-7-4-12-9-15 3 6 4 10 4 16z" fill={SILVER} opacity={0.9} testID="avatar-greying" />
          )}
          {midlife && <Path d="M31 31q11-3 22 0" stroke={shade(skin, 0.3)} strokeWidth={1.400} strokeLinecap="round" fill="none" opacity={elder ? 0.9 : 0.5} />}
          {elder && <Path d="M33 26q9-2 18 0" stroke={shade(skin, 0.3)} strokeWidth={1.400} strokeLinecap="round" fill="none" opacity={0.8} />}
          {avatar.facialHair === "stubble" && <Path d="M15 52a27 27 0 0 0 54 0c-3 15-14 22-27 22S18 67 15 52z" fill={hair} opacity={0.24} />}
          {avatar.facialHair === "beard" && <Path d="M13 48c2 4 4 6 7 7 4 3 12 1 22 1s18 2 22-1c3-1 5-3 7-7-1 17-13 27-29 27S14 65 13 48z" fill={hair} />}
          {look === "male" && !sleeping && effect !== "bandaged" && <Path d="M25 37.500h11M48 37.500h11" stroke={mix(hair, skin, 0.2)} strokeWidth={2.800} strokeLinecap="round" />}
          {eyes()}
          {look === "female" && !sleeping && !blinking && (
            <Path d="M25.500 43l-3-2.500M58.500 43l3-2.500M26 40.500l-2-3M58 40.500l2-3" stroke={INK} strokeWidth={1.600} strokeLinecap="round" />
          )}
          {mouth()}
          {(avatar.facialHair === "moustache" || avatar.facialHair === "beard") && (
            <Path d="M31 56.500q5.500-4.500 11-1q5.500-3.500 11 1q-5.500 3-11 1q-5.500 2-11-1z" fill={avatar.facialHair === "beard" ? mix(hair, "#000000", 0.15) : hair} />
          )}
          {look === "female" && (
            <>
              <Circle cx="11.500" cy="56" r="2.800" fill="#F5C542" />
              <Circle cx="72.500" cy="56" r="2.800" fill="#F5C542" />
            </>
          )}
          {effect === "heartbroken" && <Path d="M29 52c3 4 4 6 4 8a4 4 0 0 1-8 0c0-2 1-4 4-8z" fill="#5DB7E8" />}
          {elder && avatar.accessory !== "glasses" && !sleeping && (
            <>
              {/* Reading glasses, worn low. */}
              <Path d="M22 49h18v3a9 7 0 0 1-18 0zM44 49h18v3a9 7 0 0 1-18 0z" stroke={INK} strokeWidth={1.800} fill="#FFFFFF" fillOpacity={0.18} strokeLinejoin="round" />
              <Path d="M40 50h4M22 50l-8-3M62 50l8-3" stroke={INK} strokeWidth={1.800} strokeLinecap="round" />
            </>
          )}
          {avatar.accessory === "glasses" && (
            <>
              <Circle cx="31" cy="46" r="8.500" stroke={INK} strokeWidth={2.200} fill="#FFFFFF" fillOpacity={0.12} />
              <Circle cx="53" cy="46" r="8.500" stroke={INK} strokeWidth={2.200} fill="#FFFFFF" fillOpacity={0.12} />
              <Path d="M39.500 46h5" stroke={INK} strokeWidth={2.200} />
            </>
          )}
          {gear === "headphones" && (
            <>
              <Path d="M9 46a33 33 0 0 1 66 0" stroke="#2A2740" strokeWidth={5} fill="none" strokeLinecap="round" />
              <Rect x="2" y="38" width="13" height="22" rx="6" fill="#1C9AA0" />
              <Rect x="69" y="38" width="13" height="22" rx="6" fill="#1C9AA0" />
            </>
          )}
          {gear === "hardhat" && (
            <>
              <Path d="M12 31a30 30 0 0 1 60 0z" fill="#F6C02B" />
              <Rect x="38" y="1" width="8" height="28" rx="4" fill="#E0A615" />
              <Rect x="5" y="28" width="74" height="8" rx="4" fill="#E0A615" />
              <Path d="M20 22a24 24 0 0 1 12-14" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.5} />
            </>
          )}
          {avatar.accessory === "hat" && gear !== "hardhat" && (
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
export function AvatarBust({ avatar, gender, size = 44 }: { avatar: AvatarData; gender?: string | null; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden", alignItems: "center", backgroundColor: "#E6E8F3" }}>
      <View style={{ marginTop: size * 0.08 }}>
        <Avatar avatar={avatar} gender={gender} size={size * 2.3} animated={false} />
      </View>
    </View>
  );
}
