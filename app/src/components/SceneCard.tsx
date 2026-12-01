import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import type { Avatar as AvatarData, Needs } from "@sim/shared";
import { NATIVE, useCycle, usePulse } from "../anim";
import { poseFor, sceneFor } from "../scenes";
import { dayPartLabel, skyAt } from "../sky";
import { colors, radius } from "../theme";
import { reactionFor, thoughtFor } from "../thoughts";
import { Avatar } from "./Avatar";
import { Particles } from "./Particles";
import { Sky } from "./Sky";
import { ThoughtBubble } from "./ThoughtBubble";

interface Props {
  sceneKey: string | null;
  activityType: string | null;
  minuteOfDay: number;
  avatar: AvatarData;
  needs: Needs;
  /** Lines written for this moment of the story. Mixed in with the generic ones. */
  thoughts?: string[];
  caption: string;
  paused?: boolean;
}

const HEIGHT = 240;
const FLOOR_HEIGHT = HEIGHT * 0.3;
const WINDOW = { width: 62, height: 54 };
const THOUGHT_EVERY_MS = 7000;
const REACTION_MS = 3200;
const NIGHT = "#0D1440";

/** Dashes sliding along the floor, so walking and exercising read as movement. */
function ScrollingGround({ width, animated }: { width: number; animated: boolean }) {
  const gap = 56;
  const progress = useCycle(700, 0, animated);
  const count = Math.ceil(width / gap) + 2;
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.ground, { transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, -gap] }) }] }]}
    >
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[styles.dash, { marginRight: gap - 22 }]} />
      ))}
    </Animated.View>
  );
}

/** A warm pool of light that fades in after dark and flickers gently. */
function LampGlow({ left, bottom, strength, animated }: { left: number; bottom: number; strength: number; animated: boolean }) {
  const flicker = usePulse(1300, animated);
  if (strength <= 0.02) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: `${left}%`,
        bottom,
        opacity: flicker.interpolate({ inputRange: [0, 1], outputRange: [strength * 0.85, strength] }),
      }}
    >
      {/* Many faint rings stacked up approximate a soft radial falloff. */}
      {[170, 146, 122, 100, 80, 62, 46, 32].map((d) => (
        <View
          key={d}
          style={{ position: "absolute", left: -d / 2, bottom: -d / 2, width: d, height: d, borderRadius: d / 2, backgroundColor: "#FFD27A", opacity: 0.07 }}
        />
      ))}
    </Animated.View>
  );
}

/** The live scene: sky or room, props, ambient life, the character, and their thoughts. */
export function SceneCard({ sceneKey, activityType, minuteOfDay, avatar, needs, thoughts, caption, paused }: Props) {
  const scene = sceneFor(sceneKey);
  const pose = poseFor(activityType);
  const animated = !paused;
  const moving = pose === "walking" || pose === "exercising";
  const sleeping = pose === "sleeping";
  const [width, setWidth] = useState(388);

  const darkness = skyAt(Math.floor(minuteOfDay / 10) * 10, 1).darkness;
  // Rooms with a light on stay a little brighter than the street outside.
  const tint = darkness * (scene.outdoors ? 0.62 : scene.lamp ? 0.72 : 0.85);
  const lampStrength = Math.min(1, darkness / 0.4);
  const propBottom = (p: number) => FLOOR_HEIGHT * 0.55 + (p / 100) * (HEIGHT - FLOOR_HEIGHT);

  // Inner monologue: a new line every few seconds, replaced for a moment by a reaction when tapped.
  const [turn, setTurn] = useState(0);
  const [reaction, setReaction] = useState<string | null>(null);
  const taps = useRef(0);
  const reactionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!animated) return;
    const timer = setInterval(() => setTurn((t) => t + 1), THOUGHT_EVERY_MS);
    return () => clearInterval(timer);
  }, [animated]);
  useEffect(() => () => {
    if (reactionTimer.current) clearTimeout(reactionTimer.current);
  }, []);

  const hop = useRef(new Animated.Value(0)).current;
  const onTap = useCallback(() => {
    setReaction(reactionFor(activityType, needs, taps.current++));
    if (reactionTimer.current) clearTimeout(reactionTimer.current);
    reactionTimer.current = setTimeout(() => setReaction(null), REACTION_MS);
    hop.setValue(0);
    Animated.sequence([
      Animated.timing(hop, { toValue: 1, duration: 140, useNativeDriver: NATIVE }),
      Animated.spring(hop, { toValue: 0, friction: 3.2, tension: 160, useNativeDriver: NATIVE }),
    ]).start();
  }, [activityType, hop, needs]);

  const hopStyle = {
    transform: [
      { translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, sleeping ? -5 : -22] }) },
      { scale: hop.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) },
    ],
  };
  // Story lines lead; every third turn falls back to a mood-aware generic thought.
  const storyLine = thoughts?.length && turn % 3 !== 2 ? thoughts[Math.floor((turn * 2) / 3) % thoughts.length]! : null;
  const line = reaction ?? storyLine ?? thoughtFor(activityType, needs, turn);

  return (
    <View
      style={styles.card}
      testID="scene-card"
      accessibilityLabel={`Scene: ${scene.label}`}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      {/* Backdrop */}
      {scene.outdoors ? (
        <View style={styles.fill}>
          <Sky minuteOfDay={minuteOfDay} width={width} height={HEIGHT - FLOOR_HEIGHT + 8} moving={moving} animated={animated} />
        </View>
      ) : (
        <View style={[styles.fill, { backgroundColor: scene.backdrop }]} />
      )}
      <View style={[styles.floor, { backgroundColor: scene.floor }]}>
        {moving && <ScrollingGround width={width} animated={animated} />}
      </View>

      {scene.props.map((p, i) => (
        <Text
          key={i}
          style={{ position: "absolute", left: `${p.left}%`, bottom: propBottom(p.bottom), fontSize: p.size, lineHeight: p.size * 1.2, marginLeft: -p.size / 2 }}
        >
          {p.emoji}
        </Text>
      ))}

      {/* Ambient life */}
      {scene.ambient &&
        (scene.ambient.kind === "steam" ? (
          <Particles kind="steam" width={30} height={46} animated={animated} style={{ left: (scene.ambient.left ?? 50) * 0.01 * width - 15, bottom: FLOOR_HEIGHT + 30 }} />
        ) : (
          <Particles kind={scene.ambient.kind} width={width} height={HEIGHT - 50} animated={animated} style={{ left: 0, top: 0 }} />
        ))}

      {/* The character. Tap for a reaction. */}
      <Animated.View style={[sleeping ? styles.sleeper : styles.avatar, hopStyle]}>
        <Pressable testID="avatar-tap" accessibilityRole="button" accessibilityLabel="Say hello" onPress={onTap} hitSlop={10}>
          <Avatar avatar={avatar} pose={pose} size={sleeping ? 80 : 118} animated={animated} />
        </Pressable>
        {sleeping && <Particles kind="zzz" width={34} height={40} animated={animated} style={{ right: -40, top: -18 }} />}
        {pose === "eating" && <Particles kind="steam" width={24} height={40} animated={animated} style={{ right: -34, bottom: 26 }} />}
      </Animated.View>

      {/* Night falls over everything drawn so far. */}
      <View pointerEvents="none" style={[styles.fill, { backgroundColor: NIGHT, opacity: tint }]} />

      {/* Lights and windows sit above the dark, so they glow. */}
      {scene.window && (
        <View
          pointerEvents="none"
          style={[styles.window, { left: (scene.window.left / 100) * width - WINDOW.width / 2, top: `${scene.window.top}%` }]}
        >
          <Sky minuteOfDay={minuteOfDay} width={WINDOW.width} height={WINDOW.height} compact animated={animated} />
          <View style={styles.mullionV} />
          <View style={styles.mullionH} />
        </View>
      )}
      {scene.lamp && <LampGlow left={scene.lamp.left} bottom={propBottom(scene.lamp.bottom)} strength={lampStrength} animated={animated} />}

      <ThoughtBubble text={line} spoken={reaction !== null} />

      <View style={styles.badges} pointerEvents="none">
        <Text style={styles.badge}>{scene.label}</Text>
        <Text style={styles.badge}>{dayPartLabel(minuteOfDay)}</Text>
        {paused && <Text style={[styles.badge, styles.pausedBadge]}>Paused</Text>}
      </View>
      <View style={styles.captionBar} pointerEvents="none">
        <Text style={styles.caption} numberOfLines={2}>
          {caption}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { height: HEIGHT, borderRadius: radius.lg, overflow: "hidden", backgroundColor: colors.line },
  fill: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  floor: { position: "absolute", left: 0, right: 0, bottom: 0, height: FLOOR_HEIGHT, overflow: "hidden" },
  ground: { position: "absolute", top: 14, left: 0, flexDirection: "row" },
  dash: { width: 22, height: 4, borderRadius: 2, backgroundColor: "#FFFFFF55" },
  avatar: { position: "absolute", left: "34%", bottom: 46, alignItems: "center" },
  sleeper: { position: "absolute", left: "50%", marginLeft: -8, bottom: 48, alignItems: "center" },
  window: { position: "absolute", width: WINDOW.width, height: WINDOW.height, borderRadius: 6, borderWidth: 3, borderColor: "#FFFFFFE6", overflow: "hidden", backgroundColor: "#9CD0F2" },
  mullionV: { position: "absolute", left: WINDOW.width / 2 - 4, top: 0, bottom: 0, width: 2, backgroundColor: "#FFFFFFE6" },
  mullionH: { position: "absolute", top: WINDOW.height / 2 - 4, left: 0, right: 0, height: 2, backgroundColor: "#FFFFFFE6" },
  badges: { position: "absolute", top: 10, left: 10, flexDirection: "row", gap: 6 },
  badge: { backgroundColor: "#FFFFFFD9", color: colors.ink, fontSize: 12, fontWeight: "600", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, overflow: "hidden" },
  pausedBadge: { backgroundColor: colors.ink, color: "#FFFFFF" },
  captionBar: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: "#00000073", padding: 10 },
  caption: { color: "#FFFFFF", fontSize: 15, fontWeight: "600" },
});
