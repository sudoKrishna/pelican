import { useEffect, type ReactNode } from "react";
import { Animated, StyleSheet } from "react-native";
import { SCREEN_MS, timingTo, useAnimatedValue } from "../motion";

export function ScreenTransition({
  direction,
  children,
}: {
  direction: "forward" | "back";
  children: ReactNode;
}) {
  const progress = useAnimatedValue(0);

  useEffect(() => {
    progress.setValue(0);
    timingTo(progress, 1, SCREEN_MS).start();
  }, [progress]);

  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [direction === "forward" ? 42 : -42, 0],
  });

  return (
    <Animated.View
      style={[
        styles.fill,
        {
          opacity: progress,
          transform: [{ translateX }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
