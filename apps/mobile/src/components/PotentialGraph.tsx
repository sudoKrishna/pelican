import { useEffect, useMemo, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { EASE_OUT, springTo, useAnimatedValue } from "../motion";
import type { ThemeColors } from "../theme";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const PATH = "M 24 148 C 78 146, 108 132, 142 108 C 186 76, 228 52, 296 34";
const PATH_LENGTH = 340;

export function PotentialGraph({ colors }: { colors: ThemeColors }) {
  const draw = useAnimatedValue(PATH_LENGTH);
  const [dots] = useState(() => [0, 1, 2, 3].map(() => new Animated.Value(0)));
  const glow = useAnimatedValue(0.4);

  useEffect(() => {
    Animated.timing(draw, {
      toValue: 0,
      duration: 1100,
      easing: EASE_OUT,
      useNativeDriver: false,
    }).start(() => {
      Animated.stagger(
        90,
        dots.map((dot) =>
          Animated.sequence([springTo(dot, 1.2), springTo(dot, 1)]),
        ),
      ).start();
      Animated.loop(
        Animated.sequence([
          Animated.timing(glow, {
            toValue: 1,
            duration: 900,
            useNativeDriver: true,
          }),
          Animated.timing(glow, {
            toValue: 0.45,
            duration: 900,
            useNativeDriver: true,
          }),
        ]),
      ).start();
    });
  }, [dots, draw, glow]);

  const markers = useMemo(
    () => [
      { x: 24, y: 148, label: "30" },
      { x: 118, y: 118, label: "" },
      { x: 206, y: 68, label: "" },
      { x: 296, y: 34, label: "70" },
    ],
    [],
  );

  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <View style={styles.chart}>
        <Svg width="100%" height={180} viewBox="0 0 320 180">
          <Defs>
            <LinearGradient id="curve" x1="0" y1="1" x2="1" y2="0">
              <Stop offset="0" stopColor={colors.accent} />
              <Stop offset="1" stopColor={colors.green} />
            </LinearGradient>
          </Defs>
          <Path
            d={PATH}
            stroke={colors.fill}
            strokeWidth={8}
            fill="none"
            strokeLinecap="round"
          />
          <AnimatedPath
            d={PATH}
            stroke="url(#curve)"
            strokeWidth={8}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${PATH_LENGTH} ${PATH_LENGTH}`}
            strokeDashoffset={draw}
          />
        </Svg>
        {markers.map((marker, index) => {
          const dot = dots[index];
          if (!dot) {
            return null;
          }
          return (
            <Animated.View
              key={`${marker.x}-${marker.y}`}
              style={[
                styles.dot,
                {
                  left: `${(marker.x / 320) * 100}%`,
                  top: marker.y - 7,
                  backgroundColor: index === 3 ? colors.green : colors.accent,
                  transform: [{ scale: dot }],
                },
              ]}
            />
          );
        })}
        <Animated.View
          style={[
            styles.goalGlow,
            {
              opacity: glow,
              backgroundColor: `${colors.green}55`,
            },
          ]}
        />
        <Text style={[styles.axis, styles.axisStart, { color: colors.secondary }]}>
          30
        </Text>
        <Text style={[styles.axis, styles.axisEnd, { color: colors.label }]}>70</Text>
      </View>
      <View style={styles.timeline}>
        <Text style={[styles.timeLabel, { color: colors.secondary }]}>Week 1</Text>
        <Text style={[styles.timeLabel, { color: colors.secondary }]}>Week 3</Text>
        <Text style={[styles.timeLabel, { color: colors.secondary }]}>Week 6</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 28,
    paddingHorizontal: 12,
    paddingTop: 18,
    paddingBottom: 14,
  },
  chart: {
    height: 180,
  },
  dot: {
    position: "absolute",
    width: 14,
    height: 14,
    marginLeft: -7,
    borderRadius: 7,
    borderWidth: 3,
    borderColor: "#FFFFFF",
  },
  goalGlow: {
    position: "absolute",
    right: 10,
    top: 16,
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  axis: {
    position: "absolute",
    fontSize: 13,
    fontWeight: "700",
  },
  axisStart: { left: 8, top: 154 },
  axisEnd: { right: 8, top: 8 },
  timeline: {
    marginTop: 4,
    paddingHorizontal: 8,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  timeLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
});
