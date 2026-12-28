import { useAnimatedValue } from "../motion";
import { useEffect } from "react";
import { Animated, StyleSheet, View } from "react-native";

export function IntensityDots({
  count,
  active,
  color,
}: {
  count: number;
  active: boolean;
  color: string;
}) {
  const pulse = useAnimatedValue(1);

  useEffect(() => {
    if (!active) {
      pulse.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1.18,
          duration: 520,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: 520,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [active, pulse]);

  return (
    <View style={styles.row}>
      {Array.from({ length: 3 }).map((_, index) => (
        <Animated.View
          key={index}
          style={[
            styles.dot,
            {
              backgroundColor: index < count ? color : "rgba(142,142,147,0.35)",
              transform: [{ scale: active && index < count ? pulse : 1 }],
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
