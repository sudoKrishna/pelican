import { useEffect, useState, type ReactNode } from "react";
import { Animated, Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Circle } from "react-native-svg";
import { springTo, useAnimatedValue } from "../motion";
import { tokens } from "../theme";

export function ScreenCanvas({ children }: { children: ReactNode }) {
  return (
    <LinearGradient colors={[...tokens.gradient]} style={styles.canvas}>
      {children}
    </LinearGradient>
  );
}

export function Card({
  children,
  style,
}: {
  children: ReactNode;
  style?: ViewStyle;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function PressScale({
  children,
  onPress,
  style,
}: {
  children: ReactNode;
  onPress?: () => void;
  style?: ViewStyle;
}) {
  const scale = useAnimatedValue(1);
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => springTo(scale, 0.97).start()}
      onPressOut={() => springTo(scale, 1).start()}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

export function Ring({
  progress,
  size = 132,
  stroke = 10,
  color = tokens.color.ring,
  children,
}: {
  progress: number;
  size?: number;
  stroke?: number;
  color?: string;
  children?: ReactNode;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, progress));
  const fill = useAnimatedValue(0);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    fill.setValue(0);
    Animated.spring(fill, {
      toValue: clamped,
      friction: 8,
      tension: 40,
      useNativeDriver: false,
    }).start();
    const id = fill.addListener(({ value }) => setShown(value));
    return () => fill.removeListener(id);
  }, [clamped, fill]);

  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={tokens.color.track}
          strokeWidth={stroke}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={circumference * (1 - shown)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

export function CountUp({
  value,
  style,
}: {
  value: number;
  style?: object;
}) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const started = Date.now();
    let frame = 0;
    const tick = () => {
      const t = Math.min(1, (Date.now() - started) / 700);
      const eased = 1 - (1 - t) ** 3;
      setShown(value * eased);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <Text style={style}>{Math.round(shown)}</Text>;
}

const styles = StyleSheet.create({
  canvas: { flex: 1 },
  card: {
    backgroundColor: tokens.color.card,
    borderRadius: tokens.radius.card,
    padding: tokens.space.md,
    ...tokens.shadow.card,
  },
});
