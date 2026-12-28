import { useEffect, useMemo } from "react";
import { Animated, StyleSheet, View, useWindowDimensions } from "react-native";
import { useAnimatedValue } from "../motion";

const COLORS = ["#F08A5D", "#000000", "#F2C14E", "#5B8DEF", "#E85D75", "#7DCEA0"];

export function ConfettiBurst({ active }: { active: boolean }) {
  const { width } = useWindowDimensions();
  const pieces = useMemo(
    () =>
      Array.from({ length: 28 }, (_, index) => ({
        id: index,
        left: ((index * 37) % 100) / 100,
        delay: (index % 7) * 40,
        color: COLORS[index % COLORS.length] ?? "#F08A5D",
        drift: ((index % 5) - 2) * 18,
        size: 6 + (index % 5),
      })),
    [],
  );

  if (!active) {
    return null;
  }

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((piece) => (
        <Piece key={piece.id} {...piece} width={width} />
      ))}
    </View>
  );
}

function Piece({
  left,
  delay,
  color,
  drift,
  size,
  width,
}: {
  left: number;
  delay: number;
  color: string;
  drift: number;
  size: number;
  width: number;
}) {
  const progress = useAnimatedValue(0);

  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: 1400,
      delay,
      useNativeDriver: true,
    }).start();
  }, [delay, progress]);

  return (
    <Animated.View
      style={[
        styles.piece,
        {
          left: left * width,
          width: size,
          height: size * 1.6,
          backgroundColor: color,
          opacity: progress.interpolate({
            inputRange: [0, 0.8, 1],
            outputRange: [1, 1, 0],
          }),
          transform: [
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [-20, 520],
              }),
            },
            {
              translateX: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [0, drift],
              }),
            },
            {
              rotate: progress.interpolate({
                inputRange: [0, 1],
                outputRange: ["0deg", "220deg"],
              }),
            },
          ],
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  piece: {
    position: "absolute",
    top: 0,
    borderRadius: 2,
  },
});
