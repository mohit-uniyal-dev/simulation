import { useEffect, useRef } from "react";
import { Animated, Easing, Platform } from "react-native";

/** Transforms and opacity can run on the native driver; the web has none. */
export const NATIVE = Platform.OS !== "web";

/** A value that swings 0 -> 1 -> 0 forever. `halfMs` is the time for one direction. */
export function usePulse(halfMs: number, active = true): Animated.Value {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!active) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(value, { toValue: 1, duration: halfMs, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE }),
        Animated.timing(value, { toValue: 0, duration: halfMs, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [active, halfMs, value]);
  return value;
}

/**
 * A value that runs 0 -> 1 and restarts, forever. `start` (0-1) is where the first
 * pass begins, so several loops with the same duration do not move in step.
 */
export function useCycle(durationMs: number, start = 0, active = true): Animated.Value {
  const value = useRef(new Animated.Value(start)).current;
  useEffect(() => {
    if (!active) return;
    let loop: Animated.CompositeAnimation | null = null;
    const first = Animated.timing(value, {
      toValue: 1,
      duration: durationMs * (1 - start),
      easing: Easing.linear,
      useNativeDriver: NATIVE,
    });
    first.start(({ finished }) => {
      if (!finished) return;
      value.setValue(0);
      loop = Animated.loop(
        Animated.timing(value, { toValue: 1, duration: durationMs, easing: Easing.linear, useNativeDriver: NATIVE }),
      );
      loop.start();
    });
    return () => {
      first.stop();
      loop?.stop();
    };
  }, [active, durationMs, start, value]);
  return value;
}

/** Deterministic 0-1 pseudo-random number from an index, so layouts are stable between renders. */
export function scatter(index: number, salt = 0): number {
  const x = Math.sin((index + 1) * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}
