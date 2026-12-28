import { useEffect } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";
import { hapticLight } from "../haptics";
import { useAnimatedValue } from "../motion";
import { onboarding } from "../theme";
import { Glyph } from "./Glyph";

export function ProgressHeader({
  progress,
  onBack,
}: {
  progress: number;
  onBack: () => void;
}) {
  const width = useAnimatedValue(progress);

  useEffect(() => {
    Animated.spring(width, {
      toValue: Math.max(0.04, Math.min(1, progress)),
      friction: 9,
      tension: 80,
      useNativeDriver: false,
    }).start();
  }, [progress, width]);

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
        accessibilityRole="button"
        accessibilityLabel="Back"
      >
        <Glyph name="chevron-left" size={22} />
      </Pressable>
      <View style={styles.track}>
        <Animated.View style={[styles.fill, { width: fillWidth }]} />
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
    paddingTop: 4,
    paddingBottom: 8,
  },
  track: {
    flex: 1,
    height: 3,
    borderRadius: 999,
    overflow: "hidden",
    backgroundColor: onboarding.track,
  },
  fill: {
    height: 3,
    borderRadius: 999,
    backgroundColor: onboarding.ink,
  },
});
