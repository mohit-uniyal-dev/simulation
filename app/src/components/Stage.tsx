import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { KEEPSAKE_SLOTS, TRAITS, isTraitKey, packFor, presentationForName, professionInfo, type Keepsake, type Avatar as AvatarData, type Needs, type StatusEffectKind } from "@sim/shared";
import { NATIVE, scatter, useCycle, usePulse } from "../anim";
import { Icon } from "../art/Icons";
import { SceneProp } from "../art/SceneProps";
import { avatarForPerson } from "../options";
import { ACTIVITY_ICON, poseFor, sceneFor } from "../scenes";
import { dayPartLabel, skyAt } from "../sky";
import { colors, fonts, radius, shadow, space } from "../theme";
import { reactionFor, thoughtFor } from "../thoughts";
import { Avatar } from "./Avatar";
import { Particles } from "./Particles";
import { Sky } from "./Sky";
import { ThoughtBubble } from "./ThoughtBubble";

/** Someone, or something, that has brought a decision onto the stage. */
export interface Visitor {
  kind: "npc" | "phone" | "letter" | "self";
  name: string | null;
  role: string | null;
  /** What they say. */
  line: string;
  risky: boolean;
  /** Game minutes left to decide. */
  minutesLeft: number;
  /** How many other decisions are waiting behind this one. */
  more: number;
  disabled: boolean;
  onDecide: () => void;
}

interface Props {
  sceneKey: string | null;
  locale: string;
  /** Starter profession: picks the workplace art and what the avatar wears at work. */
  profession: string;
  activityType: string | null;
  minuteOfDay: number;
  avatar: AvatarData;
  gender: string;
  needs: Needs;
  /** Lines written for this moment of the story. */
  thoughts?: string[];
  caption: string;
  /** The caption and the place together, so the art can follow the words ("staff room", "auto", "drive"). */
  hint: string;
  /** Age in years, for how the character looks. */
  age: number;
  paused?: boolean;
  effect: StatusEffectKind | null;
  /** Money is tight: the character thinks about it. */
  lowCash: boolean;
  /** Everything that has earned a place in their room, oldest first. */
  keepsakes?: Keepsake[];
  /** Trait keys they hold, which colour what they think about. */
  traits?: string[];
  /** The first hour of a new life: the first thought is a greeting. */
  firstMorning?: boolean;
  visitor: Visitor | null;
  /** Space kept clear at the top for the HUD. */
  topInset: number;
}

const KEEPSAKE_ART: Record<Keepsake["kind"], string> = { photo: "keepPhoto", planter: "keepPlanter", lamp: "keepLamp", trophy: "keepTrophy", coin_jar: "keepJar", journals: "keepJournals" };

const THOUGHT_EVERY_MS = 7000;
const REACTION_MS = 3200;
const NIGHT = "#0D1440";
const FLOOR = 0.34;
const AVATAR_X = 0.34;
const AVATAR_DEPTH = 28;

export function clockLeft(gameMinutes: number): string {
  const left = Math.max(0, Math.round(gameMinutes));
  const h = Math.floor(left / 60);
  return h > 0 ? `${h}h ${String(left % 60).padStart(2, "0")}m` : `${left}m`;
}

function Gradient({ id, from, to, width, height }: { id: string; from: string; to: string; width: number; height: number }) {
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={from} />
          <Stop offset="1" stopColor={to} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width={width} height={height} fill={`url(#${id})`} />
    </Svg>
  );
}

/** Distant buildings along the horizon. */
function Skyline({ width, height }: { width: number; height: number }) {
  const count = 9;
  const w = width / count;
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height, flexDirection: "row", alignItems: "flex-end", opacity: 0.55 }}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={{ width: w + 1, height: height * (0.35 + scatter(i, 21) * 0.65), backgroundColor: i % 2 ? "#7F93B8" : "#93A6C8", borderTopLeftRadius: 4, borderTopRightRadius: 4 }} />
      ))}
    </View>
  );
}

/** Dashes sliding along the floor, so walking and exercising read as movement. */
function ScrollingGround({ width, animated }: { width: number; animated: boolean }) {
  const gap = 64;
  const progress = useCycle(700, 0, animated);
  const count = Math.ceil(width / gap) + 2;
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.ground, { transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, -gap] }) }] }]}
    >
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[styles.dash, { marginRight: gap - 26 }]} />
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
      style={{ position: "absolute", left, bottom, opacity: flicker.interpolate({ inputRange: [0, 1], outputRange: [strength * 0.85, strength] }) }}
    >
      {/* Many faint rings stacked up approximate a soft radial falloff. */}
      {[260, 220, 184, 150, 120, 92, 68, 46].map((d) => (
        <View key={d} style={{ position: "absolute", left: -d / 2, bottom: -d / 2, width: d, height: d, borderRadius: d / 2, backgroundColor: "#FFD27A", opacity: 0.05 }} />
      ))}
    </Animated.View>
  );
}

/** The speech bubble a visitor brings: what they say, how long is left, and the way in to the choice. */
function DecisionBubble({ visitor, top, tailLeft }: { visitor: Visitor; top: number; tailLeft: number }) {
  const pop = useRef(new Animated.Value(0)).current;
  const nudge = usePulse(700, !visitor.disabled);
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 6, tension: 90, useNativeDriver: NATIVE }).start();
  }, [pop]);
  const who = visitor.kind === "phone" ? (visitor.name ? `${visitor.name} is calling` : "A phone call") : visitor.kind === "letter" ? "A letter" : visitor.kind === "self" ? "A thought that will not go away" : (visitor.name ?? "Someone");
  return (
    <Animated.View
      testID="decision-card"
      style={[styles.decision, visitor.risky && styles.decisionRisky, { top, opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }] }]}
    >
      <View style={styles.decisionTop}>
        <Text style={styles.decisionWho} numberOfLines={1}>
          {who}
        </Text>
        {visitor.risky && (
          <View style={styles.riskTag}>
            <Icon name="warning" size={11} color="#FFFFFF" />
            <Text style={styles.riskText}>high-risk</Text>
          </View>
        )}
      </View>
      <Text style={styles.decisionLine} numberOfLines={4}>
        {visitor.line}
      </Text>
      <View style={styles.decisionFoot}>
        <Text style={[styles.decisionTime, visitor.minutesLeft < 60 && { color: colors.danger }]}>
          {clockLeft(visitor.minutesLeft)} left{visitor.more > 0 ? ` · ${visitor.more} more waiting` : ""}
        </Text>
        <Animated.View style={{ transform: [{ scale: nudge.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) }] }}>
          <Pressable
            testID="decide-button"
            accessibilityRole="button"
            accessibilityLabel="Decide"
            disabled={visitor.disabled}
            onPress={visitor.onDecide}
            hitSlop={8}
            style={({ pressed }) => [styles.decide, pressed && styles.decidePressed, visitor.disabled && { opacity: 0.45 }]}
          >
            <Text style={styles.decideText}>Decide</Text>
          </Pressable>
        </Animated.View>
      </View>
      <View style={[styles.decisionTail, visitor.risky && { borderColor: colors.danger }, { left: tailLeft }]} />
    </Animated.View>
  );
}

/**
 * The living world: a room or a street under the right sky, the character going about
 * their day, and whoever has turned up with a decision.
 */
export function Stage({ sceneKey, locale, profession, activityType, minuteOfDay, avatar, gender, needs, thoughts, caption, hint, age, paused, effect, lowCash, firstMorning, keepsakes = [], traits = [], visitor, topInset }: Props) {
  const scene = sceneFor(sceneKey, locale, profession, hint);
  // Work clothes and kit are only on while working or studying.
  // Work clothes and kit are for the workplace: they come off for marking at home.
  const atHome = (sceneKey ?? "").startsWith("home_");
  const gear = (activityType === "work" || activityType === "study") && !atHome ? professionInfo(profession).gear : null;
  // An evening in is spent sitting down.
  const pose = activityType === "leisure" && sceneKey === "home_living_leisure" ? "sitting" : poseFor(activityType);
  // Whoever is sitting gets something to sit on.
  const seat = pose === "sitting" ? "armchair" : pose === "eating" ? "stool" : pose === "working" ? (scene.outdoors ? "stool" : "chair") : null;
  const animated = !paused;
  const moving = pose === "walking" || pose === "exercising";
  const sleeping = pose === "sleeping";
  const [size, setSize] = useState({ width: 390, height: 640 });
  const { width: W, height: H } = size;

  const floorH = H * FLOOR;
  const wallH = H - floorH;
  const darkness = skyAt(Math.floor(minuteOfDay / 10) * 10, 1).darkness;
  // Rooms with a light on stay a little brighter than the street outside.
  const tint = darkness * (scene.outdoors ? 0.62 : scene.lamp ? 0.7 : 0.85);
  const lampStrength = Math.min(1, darkness / 0.4);
  /** Distance from the bottom of the stage to where something at this depth stands. */
  const standAt = (depth: number) => floorH * (0.2 + 0.8 * (depth / 100));
  const avatarSize = Math.min(250, Math.max(150, H * 0.36));
  const avatarLeft = W * AVATAR_X;
  const avatarBottom = standAt(AVATAR_DEPTH);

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
  useEffect(() => () => void (reactionTimer.current && clearTimeout(reactionTimer.current)), []);

  const hop = useRef(new Animated.Value(0)).current;
  const onTap = useCallback(() => {
    setReaction(reactionFor(activityType, needs, taps.current++, effect));
    if (reactionTimer.current) clearTimeout(reactionTimer.current);
    reactionTimer.current = setTimeout(() => setReaction(null), REACTION_MS);
    hop.setValue(0);
    Animated.sequence([
      Animated.timing(hop, { toValue: 1, duration: 140, useNativeDriver: NATIVE }),
      Animated.spring(hop, { toValue: 0, friction: 3.2, tension: 160, useNativeDriver: NATIVE }),
    ]).start();
  }, [activityType, effect, hop, needs]);
  const hopStyle = {
    transform: [
      { translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, sleeping || effect === "bandaged" ? -5 : -24] }) },
      { scale: hop.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) },
    ],
  };
  const traitLines = traits.filter(isTraitKey).flatMap((key) => TRAITS[key].thoughts);

  // Keepsakes stand on one shelf at home: the newest six, so the room never clutters.
  const hasShelf = sceneKey === "home_bedroom_sleep" || sceneKey === "home_living_leisure";
  const onShow = hasShelf ? keepsakes.slice(-KEEPSAKE_SLOTS) : [];
  const [openKeepsake, setOpenKeepsake] = useState<string | null>(null);
  const keepsakeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (keepsakeTimer.current && clearTimeout(keepsakeTimer.current)), []);
  const showKeepsake = (key: string) => {
    setOpenKeepsake((open) => (open === key ? null : key));
    if (keepsakeTimer.current) clearTimeout(keepsakeTimer.current);
    keepsakeTimer.current = setTimeout(() => setOpenKeepsake(null), 4500);
  };
  const shelfLeft = W * 0.4;
  const shelfWidth = W * 0.56;
  const shelfTop = H * 0.37;
  const slot = shelfWidth / KEEPSAKE_SLOTS;
  const tipFor = onShow.find((k) => k.key === openKeepsake) ?? null;

  const welcome = firstMorning && turn === 0 ? "First morning of the rest of it. Right. Let's see what today brings." : null;
  const line = reaction ?? welcome ?? thoughtFor(activityType, needs, turn, thoughts, effect, lowCash ? packFor(locale).currency.unit : null, traitLines);

  // A visitor walks in from the right.
  const enter = useRef(new Animated.Value(0)).current;
  const bedside = visitor !== null && visitor.kind !== "self" && sleeping;
  const hasGuest = visitor !== null && visitor.kind !== "self" && !bedside;
  useEffect(() => {
    if (!hasGuest) {
      enter.setValue(0);
      return;
    }
    Animated.spring(enter, { toValue: 1, friction: 8, tension: 50, useNativeDriver: NATIVE }).start();
  }, [enter, hasGuest]);
  const ring = usePulse(260, animated && (visitor?.kind === "phone" || bedside));
  const glow = usePulse(900, animated && bedside);

  const bed = scene.bed !== undefined ? scene.props[scene.bed] : undefined;
  const windowW = W * 0.24;
  const windowH = windowW * 0.9;

  // Furniture is drawn back to front, with the character slotted in at their own depth.
  const layers: { depth: number; node: ReactNode }[] = scene.props.map((p, i) => {
    const px = (p.size / 100) * W;
    return {
      depth: p.depth ?? 50,
      node: (
        <View key={`p${i}`} pointerEvents="none" style={{ position: "absolute", left: (p.x / 100) * W - px / 2, bottom: standAt(p.depth ?? 50) }}>
          <SceneProp name={p.name} size={px} minuteOfDay={minuteOfDay} />
        </View>
      ),
    };
  });

  if (seat) {
    const seatSize = avatarSize * (seat === "armchair" ? 0.86 : 0.7);
    layers.push({
      depth: AVATAR_DEPTH + 0.5,
      node: (
        <View key="seat" testID="seat" pointerEvents="none" style={{ position: "absolute", left: avatarLeft - seatSize / 2, bottom: avatarBottom - 2 }}>
          <SceneProp name={seat} size={seatSize} />
        </View>
      ),
    });
  }

  const sleeperLeft = bed ? (bed.x / 100) * W - avatarSize * 0.34 : avatarLeft;
  const sleeperBottom = bed ? standAt(bed.depth ?? 50) + ((bed.size / 100) * W) * 0.2 : avatarBottom;
  layers.push({
    depth: sleeping && bed ? (bed.depth ?? 50) - 1 : AVATAR_DEPTH,
    node: (
      <Animated.View
        key="avatar"
        style={[
          { position: "absolute" },
          sleeping ? { left: sleeperLeft, bottom: sleeperBottom } : { left: avatarLeft - avatarSize * 0.3, bottom: avatarBottom },
          hopStyle,
        ]}
      >
        {!sleeping && <View pointerEvents="none" style={[styles.shadow, { width: avatarSize * 0.44, left: avatarSize * 0.08 }]} />}
        <Pressable testID="avatar-tap" accessibilityRole="button" accessibilityLabel="Say hello" onPress={onTap} hitSlop={10}>
          <Avatar avatar={avatar} gender={gender} pose={pose} size={sleeping ? avatarSize * 0.62 : avatarSize} animated={animated} effect={effect} gear={gear} age={age} />
        </Pressable>
        {gear && !sleeping && <View testID={`work-gear-${gear}`} pointerEvents="none" />}
        {sleeping && <Particles kind="zzz" width={40} height={46} animated={animated} style={{ right: -34, top: -30 }} />}
        {pose === "eating" && <Particles kind="steam" width={26} height={44} animated={animated} style={{ right: -30, bottom: avatarSize * 0.3 }} />}
        {effect === "inspired" && !sleeping && <Particles kind="sparkles" width={avatarSize * 0.7} height={avatarSize * 0.5} animated={animated} style={{ left: -6, top: -10 }} />}
        {effect === "heartbroken" && !sleeping && <Particles kind="rain" width={avatarSize * 0.5} height={30} animated={animated} style={{ left: 4, top: -34 }} />}
      </Animated.View>
    ),
  });

  if (visitor && hasGuest) {
    const guestSize = avatarSize * 0.94;
    const slide = enter.interpolate({ inputRange: [0, 1], outputRange: [W * 0.45, 0] });
    layers.push({
      depth: AVATAR_DEPTH - 6,
      node: (
        <Animated.View key="visitor" pointerEvents="none" testID="visitor" style={{ position: "absolute", left: W * 0.72 - guestSize * 0.3, bottom: standAt(AVATAR_DEPTH - 6), transform: [{ translateX: slide }] }}>
          {visitor.kind === "npc" ? (
            <>
              <View style={[styles.shadow, { width: guestSize * 0.44, left: guestSize * 0.08 }]} />
              <View style={{ transform: [{ scaleX: -1 }] }}>
                <Avatar avatar={avatarForPerson(visitor.name ?? "Someone", visitor.role ?? "other")} gender={presentationForName(visitor.name ?? "")} pose="standing" size={guestSize} animated={animated} />
              </View>
            </>
          ) : (
            <Animated.View style={{ marginBottom: guestSize * 0.42, marginLeft: guestSize * 0.12, transform: [{ rotate: ring.interpolate({ inputRange: [0, 1], outputRange: ["-7deg", "7deg"] }) }] }}>
              <SceneProp name={visitor.kind} size={guestSize * (visitor.kind === "letter" ? 0.24 : 0.26)} />
            </Animated.View>
          )}
          {visitor.name && visitor.kind === "npc" ? (
            <View style={[styles.nameTag, { left: guestSize * 0.3 - 44 }]}>
              <Text style={styles.nameTagText} numberOfLines={1}>
                {visitor.name}
              </Text>
            </View>
          ) : null}
        </Animated.View>
      ),
    });
  }
  layers.sort((a, b) => b.depth - a.depth);

  const headTop = H - avatarBottom - avatarSize * (sleeping ? 0.5 : 0.98);
  const bubbleTop = topInset + 8;

  return (
    <View
      style={styles.stage}
      testID="scene-card"
      accessibilityLabel={`Scene: ${scene.label}`}
      onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
    >
      {/* Backdrop */}
      <View pointerEvents="none" style={[styles.fill, { height: wallH + 2, bottom: undefined }]}>
        {scene.outdoors ? (
          <>
            <Sky minuteOfDay={minuteOfDay} width={W} height={wallH + 2} moving={moving} animated={animated} />
            {scene.skyline && <Skyline width={W} height={wallH * 0.3} />}
          </>
        ) : (
          <>
            <Gradient id="wall" from={scene.wall[0]} to={scene.wall[1]} width={W} height={wallH + 2} />
            <View style={styles.skirting} />
          </>
        )}
      </View>
      <View pointerEvents="none" style={[styles.floor, { height: floorH }]}>
        <Gradient id="floor" from={scene.floor[0]} to={scene.floor[1]} width={W} height={floorH} />
        {moving && <ScrollingGround width={W} animated={animated} />}
      </View>

      {scene.wallProps?.map((p, i) => {
        const px = (p.size / 100) * W;
        return (
          <View key={`w${i}`} pointerEvents="none" style={{ position: "absolute", left: (p.x / 100) * W - px / 2, top: Math.max(topInset - 20, (p.y / 100) * H) }}>
            <SceneProp name={p.name} size={px} minuteOfDay={minuteOfDay} />
          </View>
        );
      })}

      {/* Ambient life */}
      {scene.ambient &&
        (scene.ambient.kind === "steam" ? (
          <Particles kind="steam" width={34} height={52} animated={animated} style={{ left: ((scene.ambient.x ?? 50) / 100) * W - 17, bottom: floorH + W * 0.2 }} />
        ) : (
          <Particles kind={scene.ambient.kind} width={W} height={H * 0.8} animated={animated} style={{ left: 0, top: 0 }} />
        ))}

      {layers.map((l) => l.node)}

      {onShow.length > 0 && (
        <View style={{ position: "absolute", left: shelfLeft, top: shelfTop - slot, width: shelfWidth, height: slot + 8 }} testID="keepsake-shelf">
          <View style={styles.shelf} pointerEvents="none" />
          {onShow.map((k, i) => (
            <Pressable
              key={k.key}
              testID={`keepsake-${k.kind}`}
              accessibilityRole="button"
              accessibilityLabel={k.name}
              onPress={() => showKeepsake(k.key)}
              hitSlop={6}
              style={{ position: "absolute", left: i * slot + 1, bottom: 7, width: slot - 2, height: slot - 2 }}
            >
              <SceneProp name={KEEPSAKE_ART[k.kind]} size={slot - 2} />
            </Pressable>
          ))}
        </View>
      )}

      {/* Night falls over everything drawn so far. */}
      <View pointerEvents="none" style={[styles.fill, { backgroundColor: NIGHT, opacity: tint }]} />

      {/* Lights and windows sit above the dark, so they glow. */}
      {scene.window && (
        <View
          pointerEvents="none"
          style={[styles.window, { width: windowW, height: windowH, left: (scene.window.x / 100) * W - windowW / 2, top: Math.max(topInset + 6, (scene.window.y / 100) * H) }]}
        >
          <Sky minuteOfDay={minuteOfDay} width={windowW - 8} height={windowH - 8} compact animated={animated} />
          <View style={styles.mullionV} />
          <View style={styles.mullionH} />
        </View>
      )}
      {scene.lamp && (
        <LampGlow left={(scene.lamp.x / 100) * W} bottom={standAt(scene.lamp.depth) + scene.lamp.height * avatarSize * 0.5} strength={lampStrength} animated={animated} />
      )}

      {/* Asleep: the decision arrives as a phone lighting up beside the bed, above the dark so it glows. */}
      {bedside && (
        <View
          testID="bedside-alert"
          pointerEvents="none"
          style={{ position: "absolute", left: Math.min(W - 70, sleeperLeft + avatarSize * 0.72), bottom: sleeperBottom + avatarSize * 0.42 }}
        >
          {[120, 92, 66, 44].map((d, i) => (
            <Animated.View
              key={d}
              style={{
                position: "absolute",
                left: 22 - d / 2,
                top: 28 - d / 2,
                width: d,
                height: d,
                borderRadius: d / 2,
                backgroundColor: "#8DE3E6",
                opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.05 + i * 0.02, 0.14 + i * 0.03] }),
                transform: [{ scale: glow.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.12] }) }],
              }}
            />
          ))}
          <Animated.View style={{ transform: [{ rotate: ring.interpolate({ inputRange: [0, 1], outputRange: ["-9deg", "9deg"] }) }] }}>
            <SceneProp name="phone" size={56} />
          </Animated.View>
        </View>
      )}

      {/* Legibility: a soft shade under the HUD and behind the caption. */}
      <View pointerEvents="none" style={styles.topShade}>
        <Gradient id="top" from="rgba(21,18,43,0.42)" to="rgba(21,18,43,0)" width={W} height={110} />
      </View>
      <View pointerEvents="none" style={styles.bottomShade}>
        <Gradient id="bottom" from="rgba(21,18,43,0)" to="rgba(21,18,43,0.5)" width={W} height={90} />
      </View>

      {visitor ? (
        <DecisionBubble key={visitor.line} visitor={visitor} top={bubbleTop} tailLeft={bedside ? Math.min(W - 70, sleeperLeft + avatarSize * 0.72) + 14 : visitor.kind === "self" ? W * AVATAR_X - 30 : W * 0.72 - 30} />
      ) : null}
      {(!visitor || reaction !== null) && (
        <ThoughtBubble
          text={line}
          spoken={reaction !== null}
          style={{ left: Math.max(12, (sleeping ? sleeperLeft : avatarLeft) - 56), bottom: H - headTop + 4, maxWidth: Math.min(260, W * 0.62) }}
        />
      )}

      {tipFor && (
        <View testID="keepsake-tip" pointerEvents="none" style={[styles.keepsakeTip, { top: shelfTop + 14 }]}>
          <Text style={styles.keepsakeName}>{tipFor.name}</Text>
          <Text style={styles.keepsakeFrom}>
            Day {tipFor.day + 1} · {tipFor.from}
          </Text>
        </View>
      )}

      <View style={styles.captionBar} pointerEvents="none">
        <View style={styles.captionIcon}>
          <Icon name={(activityType && ACTIVITY_ICON[activityType]) || "star"} size={16} color="#FFFFFF" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.place} numberOfLines={1}>
            {scene.label} · {dayPartLabel(minuteOfDay)}
          </Text>
          <Text style={styles.caption} numberOfLines={2} testID="caption">
            {caption}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, overflow: "hidden", backgroundColor: colors.inkDeep },
  fill: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  floor: { position: "absolute", left: 0, right: 0, bottom: 0, overflow: "hidden" },
  skirting: { position: "absolute", left: 0, right: 0, bottom: 0, height: 7, backgroundColor: "rgba(21,18,43,0.14)" },
  ground: { position: "absolute", left: 0, top: "38%", flexDirection: "row" },
  dash: { width: 26, height: 5, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.4)" },
  shadow: { position: "absolute", bottom: -5, height: 12, borderRadius: 8, backgroundColor: "rgba(21,18,43,0.2)" },
  window: { position: "absolute", borderWidth: 4, borderColor: "#FFFFFF", borderRadius: 8, overflow: "hidden", backgroundColor: "#FFFFFF" },
  mullionV: { position: "absolute", left: "50%", marginLeft: -1.5, top: 0, bottom: 0, width: 3, backgroundColor: "#FFFFFF" },
  mullionH: { position: "absolute", top: "50%", marginTop: -1.5, left: 0, right: 0, height: 3, backgroundColor: "#FFFFFF" },
  topShade: { position: "absolute", top: 0, left: 0, right: 0, height: 110 },
  bottomShade: { position: "absolute", bottom: 0, left: 0, right: 0, height: 90 },
  nameTag: { position: "absolute", bottom: -24, width: 88, alignItems: "center" },
  nameTagText: { fontSize: 12, fontFamily: fonts.bodyMedium, color: "#FFFFFF", backgroundColor: colors.glass, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9, overflow: "hidden" },
  decision: { position: "absolute", left: space.md, right: space.md, backgroundColor: "#FFFFFF", borderRadius: radius.md, padding: space.md, gap: 6, borderWidth: 2, borderColor: colors.marigold, ...shadow(2) },
  decisionRisky: { borderColor: colors.danger },
  decisionTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm },
  decisionWho: { fontSize: 15, fontFamily: fonts.display, color: colors.primaryDark, flexShrink: 1 },
  riskTag: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.danger, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 },
  riskText: { fontSize: 11, fontFamily: fonts.bodyMedium, color: "#FFFFFF" },
  decisionLine: { fontSize: 15, lineHeight: 21, fontFamily: fonts.body, color: colors.ink },
  decisionFoot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm, marginTop: 2 },
  decisionTime: { fontSize: 13, fontFamily: fonts.bodyMedium, color: colors.muted, fontVariant: ["tabular-nums"], flexShrink: 1 },
  decide: { backgroundColor: colors.marigold, borderRadius: radius.pill, paddingHorizontal: 20, minHeight: 40, justifyContent: "center", borderBottomWidth: 3, borderBottomColor: "#C27F12" },
  decidePressed: { borderBottomWidth: 1, transform: [{ translateY: 2 }] },
  decideText: { fontSize: 16, fontFamily: fonts.display, color: colors.ink },
  decisionTail: { position: "absolute", bottom: -9, width: 16, height: 16, backgroundColor: "#FFFFFF", borderRightWidth: 2, borderBottomWidth: 2, borderColor: colors.marigold, transform: [{ rotate: "45deg" }] },
  shelf: { position: "absolute", left: -6, right: -6, bottom: 0, height: 7, borderRadius: 3, backgroundColor: "#8A5A33" },
  keepsakeTip: { position: "absolute", left: space.md, right: space.md, backgroundColor: "#FFFFFF", borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 2, borderColor: colors.marigold, zIndex: 20, ...shadow(2) },
  keepsakeName: { fontSize: 15, fontFamily: fonts.display, color: colors.ink },
  keepsakeFrom: { fontSize: 13, lineHeight: 18, fontFamily: fonts.body, color: colors.muted },
  captionBar: { position: "absolute", left: space.md, right: 84, bottom: space.md, flexDirection: "row", alignItems: "flex-end", gap: space.sm },
  captionIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.glass, borderWidth: 1, borderColor: colors.glassLine, alignItems: "center", justifyContent: "center" },
  place: { fontSize: 12, fontFamily: fonts.bodyMedium, color: "rgba(255,255,255,0.82)" },
  caption: { fontSize: 15, lineHeight: 19, fontFamily: fonts.bodyMedium, color: "#FFFFFF" },
});
