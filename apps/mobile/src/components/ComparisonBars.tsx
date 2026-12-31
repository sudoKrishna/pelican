import { useEffect } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { EASE_OUT, useAnimatedValue } from "../motion";
import { onboarding } from "../theme";

export function ComparisonBars({
  leftLabel,
  rightLabel,
}: {
  leftLabel: string;
  rightLabel: string;
}) {
  const left = useAnimatedValue(0);
  const right = useAnimatedValue(0);

  useEffect(() => {
    Animated.timing(left, {
      toValue: 1,
      duration: 700,
      easing: EASE_OUT,
      useNativeDriver: false,
    }).start();
    Animated.timing(right, {
      toValue: 1,
      duration: 980,
      delay: 120,
      easing: EASE_OUT,
      useNativeDriver: false,
    }).start();
  }, [left, right]);

  const leftHeight = left.interpolate({
    inputRange: [0, 1],
    outputRange: [12, 78],
  });
  const rightHeight = right.interpolate({
    inputRange: [0, 1],
    outputRange: [12, 168],
  });

  return (
    <View style={styles.row}>
      <View style={styles.col}>
        <Animated.View style={[styles.bar, styles.barMuted, { height: leftHeight }]}>
          <Text style={styles.mutedValue}>20%</Text>
        </Animated.View>
        <Text style={styles.label}>{leftLabel}</Text>
      </View>
      <View style={styles.col}>
        <Animated.View style={[styles.bar, styles.barInk, { height: rightHeight }]}>
          <Text style={styles.inkValue}>2X</Text>
        </Animated.View>
        <Text style={styles.label}>{rightLabel}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "flex-end",
    gap: 28,
    minHeight: 220,
  },
  col: { alignItems: "center", gap: 10, width: 120 },
  bar: {
    width: 92,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "flex-end",
    paddingBottom: 12,
  },
  barMuted: { backgroundColor: onboarding.surface },
  barInk: { backgroundColor: onboarding.ink },
  mutedValue: { fontSize: 18, fontWeight: "600", color: onboarding.subtitle },
  inkValue: { fontSize: 22, fontWeight: "600", color: onboarding.inkText },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: onboarding.subtitle,
    textAlign: "center",
  },
});
