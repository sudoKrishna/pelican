import { useEffect } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { EASE_OUT, useAnimatedValue } from "../motion";
import type { ThemeColors } from "../theme";
import { CountUp } from "./CountUp";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

function Ring({
  label,
  value,
  unit,
  color,
  colors,
  progress,
}: {
  label: string;
  value: number;
  unit: string;
  color: string;
  colors: ThemeColors;
  progress: number;
}) {
  const size = 78;
  const stroke = 7;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const anim = useAnimatedValue(0);

  useEffect(() => {
    Animated.timing(anim, {
      toValue: progress,
      duration: 900,
      easing: EASE_OUT,
      useNativeDriver: false,
    }).start();
  }, [anim, progress]);

  const offset = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [circumference, 0],
  });

  return (
    <View style={styles.item}>
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={colors.fill}
            strokeWidth={stroke}
            fill="none"
          />
          <AnimatedCircle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={color}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={offset}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </Svg>
        <View style={styles.center}>
          <CountUp
            value={value}
            style={[styles.value, { color: colors.label }]}
          />
        </View>
      </View>
      <Text style={[styles.label, { color: colors.secondary }]}>
        {label} · {unit}
      </Text>
    </View>
  );
}

export function MacroRings({
  protein,
  carbs,
  fat,
  colors,
}: {
  protein: number;
  carbs: number;
  fat: number;
  colors: ThemeColors;
}) {
  return (
    <View style={styles.row}>
      <Ring
        label="Protein"
        value={protein}
        unit="g"
        color={colors.accent}
        colors={colors}
        progress={0.82}
      />
      <Ring
        label="Carbs"
        value={carbs}
        unit="g"
        color={colors.green}
        colors={colors}
        progress={0.7}
      />
      <Ring
        label="Fat"
        value={fat}
        unit="g"
        color="#FF9F0A"
        colors={colors}
        progress={0.64}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },
  item: { alignItems: "center", flex: 1, gap: 8 },
  center: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
  value: { fontSize: 16, fontWeight: "500" },
  label: { fontSize: 12, fontWeight: "400" },
});
