import { useEffect, useRef } from "react";
import { Animated, StyleSheet, Text, View, type ViewStyle } from "react-native";
import { NATIVE } from "../anim";
import { colors, fonts, radius, shadow } from "../theme";

interface Props {
  text: string;
  /** Said out loud (a reaction to being tapped) rather than thought. */
  spoken?: boolean;
  style?: ViewStyle;
}

/** What the character is thinking, or saying when tapped. Pops in each time the line changes. */
export function ThoughtBubble({ text, spoken, style }: Props) {
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    pop.setValue(0);
    Animated.spring(pop, { toValue: 1, friction: 6, tension: 120, useNativeDriver: NATIVE }).start();
  }, [pop, text]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.wrap, style, { opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] }]}
    >
      <View style={[styles.bubble, spoken && styles.spoken]}>
        <Text testID="thought-bubble" style={[styles.text, spoken && { fontFamily: fonts.bodyMedium }]} numberOfLines={3}>
          {text}
        </Text>
      </View>
      {spoken ? (
        <View style={styles.tail} />
      ) : (
        <View style={styles.dots}>
          <View style={[styles.dot, { width: 10, height: 10 }]} />
          <View style={[styles.dot, { width: 6, height: 6, marginLeft: 3 }]} />
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", alignItems: "flex-start" },
  bubble: { backgroundColor: "#FFFFFF", borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 8, ...shadow(1) },
  spoken: { borderWidth: 2, borderColor: colors.primary },
  text: { fontSize: 14, lineHeight: 19, color: colors.ink, fontFamily: fonts.body },
  dots: { marginLeft: 22, marginTop: 3 },
  dot: { borderRadius: 6, backgroundColor: "#FFFFFF", marginTop: 2 },
  tail: { marginLeft: 24, marginTop: -5, width: 12, height: 12, backgroundColor: "#FFFFFF", borderRightWidth: 2, borderBottomWidth: 2, borderColor: colors.primary, transform: [{ rotate: "45deg" }] },
});
