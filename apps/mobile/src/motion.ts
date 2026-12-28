import { useState } from "react";
import { Animated, Easing } from "react-native";

export function useAnimatedValue(initial: number) {
  const [value] = useState(() => new Animated.Value(initial));
  return value;
}

export const EASE_OUT = Easing.out(Easing.cubic);
export const SCREEN_MS = 220;

export function springTo(
  value: Animated.Value,
  toValue: number,
  extras?: Partial<Animated.SpringAnimationConfig>,
) {
  return Animated.spring(value, {
    toValue,
    friction: 7,
    tension: 140,
    useNativeDriver: true,
    ...extras,
  });
}

export function timingTo(
  value: Animated.Value,
  toValue: number,
  duration: number,
  useNativeDriver = true,
) {
  return Animated.timing(value, {
    toValue,
    duration,
    easing: EASE_OUT,
    useNativeDriver,
  });
}
