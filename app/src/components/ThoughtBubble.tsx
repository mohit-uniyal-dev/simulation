import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import { NATIVE } from "../anim";
import { colors } from "../theme";

interface Props {
  text: string;
  /** A spoken reaction (solid tail) rather than a thought (dotted tail). */
  spoken?: boolean;
}

/** A bubble beside the character's head. It pops in again whenever the line changes. */
export function ThoughtBubble({ text, spoken }: Props) {
  const pop = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    pop.setValue(0);
    Animated.timing(pop, { toValue: 1, duration: 320, easing: Easing.out(Easing.back(1.6)), useNativeDriver: NATIVE }).start();
  }, [pop, text]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.wrap,
        { opacity: pop.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }), transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] },
      ]}
    >
      <View style={[styles.bubble, spoken && styles.spoken]}>
        <Text testID="thought-bubble" style={styles.text}>
          {text}
        </Text>
      </View>
      {spoken ? (
        <View style={styles.tail} />
      ) : (
        <>
          <View style={[styles.dot, { left: 6, bottom: -9, width: 8, height: 8 }]} />
          <View style={[styles.dot, { left: 0, bottom: -17, width: 5, height: 5 }]} />
        </>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: "53%", top: 46, maxWidth: "45%" },
  bubble: { backgroundColor: "#FFFFFFF2", borderRadius: 14, paddingHorizontal: 10, paddingVertical: 7 },
  spoken: { backgroundColor: "#FFFFFF", borderWidth: 2, borderColor: colors.primary },
  text: { fontSize: 13, fontWeight: "600", color: colors.ink, lineHeight: 17 },
  dot: { position: "absolute", borderRadius: 8, backgroundColor: "#FFFFFFF2" },
  tail: { position: "absolute", left: 8, bottom: -5, width: 10, height: 10, backgroundColor: "#FFFFFF", borderRightWidth: 2, borderBottomWidth: 2, borderColor: colors.primary, transform: [{ rotate: "45deg" }] },
});
