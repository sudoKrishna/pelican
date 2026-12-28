import { useAnimatedValue } from "../motion";
import { useEffect } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { hapticLight } from "../haptics";
import type { ThemeColors } from "../theme";

export function ProgressHeader({
  step,
  colors,
  onBack,
}: {
  step: number;
  colors: ThemeColors;
  onBack: () => void;
}) {
  const width = useAnimatedValue((step - 1) / 12);
  const shimmer = useAnimatedValue(0);

  useEffect(() => {
    Animated.spring(width, {
      toValue: Math.max(0.08, (step - 1) / 12),
      friction: 8,
      tension: 70,
      useNativeDriver: false,
    }).start();
    shimmer.setValue(0);
    Animated.sequence([
      Animated.timing(shimmer, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.timing(shimmer, {
        toValue: 0,
        duration: 280,
        useNativeDriver: true,
      }),
    ]).start();
  }, [shimmer, step, width]);

  const fillWidth = width.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => {
          void hapticLight();
          onBack();
        }}
        hitSlop={12}
        style={[styles.back, { backgroundColor: colors.card }]}
        accessibilityRole="button"
        accessibilityLabel="Back"
      >
        <Text style={[styles.backLabel, { color: colors.label }]}>‹</Text>
      </Pressable>
      <View style={[styles.track, { backgroundColor: colors.fill }]}>
        <Animated.View
          style={[
            styles.fill,
            { width: fillWidth, backgroundColor: colors.ink },
          ]}
        />
        <Animated.View
          pointerEvents="none"
          style={[
            styles.shimmer,
            {
              opacity: shimmer,
              backgroundColor: colors.card,
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 10,
  },
  back: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  backLabel: {
    fontSize: 28,
    lineHeight: 30,
    marginTop: -2,
    fontWeight: "400",
  },
  track: {
    flex: 1,
    height: 6,
    borderRadius: 999,
    overflow: "hidden",
  },
  fill: {
    height: 6,
    borderRadius: 999,
  },
  shimmer: {
    ...StyleSheet.absoluteFill,
    opacity: 0.35,
  },
});
