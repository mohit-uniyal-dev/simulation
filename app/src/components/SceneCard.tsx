import { StyleSheet, Text, View } from "react-native";
import type { Avatar as AvatarData } from "@sim/shared";
import { poseFor, sceneFor, tintFor } from "../scenes";
import { colors, radius } from "../theme";
import { Avatar } from "./Avatar";

interface Props {
  sceneKey: string | null;
  activityType: string | null;
  minuteOfDay: number;
  avatar: AvatarData;
  caption: string;
  paused?: boolean;
}

const HEIGHT = 240;
const FLOOR = 0.3;

/** The live scene: backdrop, floor, props, the avatar, and a time-of-day wash on top. */
export function SceneCard({ sceneKey, activityType, minuteOfDay, avatar, caption, paused }: Props) {
  const scene = sceneFor(sceneKey);
  const tint = tintFor(minuteOfDay);
  const pose = poseFor(activityType);
  const floorHeight = HEIGHT * FLOOR;

  return (
    <View style={styles.card} testID="scene-card" accessibilityLabel={`Scene: ${scene.label}`}>
      <View style={[styles.fill, { backgroundColor: scene.backdrop }]} />
      {scene.outdoors && <Text style={styles.sky}>{tint.sky}</Text>}
      <View style={[styles.floor, { height: floorHeight, backgroundColor: scene.floor }]} />

      {scene.props.map((p, i) => (
        <Text
          key={i}
          style={{
            position: "absolute",
            left: `${p.left}%`,
            bottom: floorHeight * 0.55 + (p.bottom / 100) * (HEIGHT - floorHeight),
            fontSize: p.size,
            lineHeight: p.size * 1.2,
            marginLeft: -p.size / 2,
          }}
        >
          {p.emoji}
        </Text>
      ))}

      {pose === "sleeping" ? (
        // Lying down: a smaller figure laid across the middle of the scene, where the bed is.
        <View style={styles.sleeper}>
          <Avatar avatar={avatar} pose={pose} size={80} animated={!paused} />
          <Text style={styles.zzz}>💤</Text>
        </View>
      ) : (
        <View style={[styles.avatar, { bottom: 46 }]}>
          <Avatar avatar={avatar} pose={pose} size={118} animated={!paused} />
        </View>
      )}

      <View pointerEvents="none" style={[styles.fill, { backgroundColor: tint.color, opacity: tint.opacity }]} />

      <View style={styles.badges}>
        <Text style={styles.badge}>{scene.label}</Text>
        <Text style={styles.badge}>{tint.label}</Text>
        {paused && <Text style={[styles.badge, styles.pausedBadge]}>Paused</Text>}
      </View>
      <View style={styles.captionBar}>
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
  floor: { position: "absolute", left: 0, right: 0, bottom: 0 },
  sky: { position: "absolute", top: 14, right: 18, fontSize: 34 },
  avatar: { position: "absolute", left: "34%", alignItems: "center" },
  sleeper: { position: "absolute", left: "50%", marginLeft: -8, bottom: 48, alignItems: "center" },
  zzz: { position: "absolute", top: 0, right: -46, fontSize: 20 },
  badges: { position: "absolute", top: 10, left: 10, flexDirection: "row", gap: 6 },
  badge: {
    backgroundColor: "#FFFFFFD9",
    color: colors.ink,
    fontSize: 12,
    fontWeight: "600",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    overflow: "hidden",
  },
  pausedBadge: { backgroundColor: colors.ink, color: "#FFFFFF" },
  captionBar: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: "#00000073", padding: 10 },
  caption: { color: "#FFFFFF", fontSize: 15, fontWeight: "600" },
});
