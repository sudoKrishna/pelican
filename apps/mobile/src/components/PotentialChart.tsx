import { useEffect } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { EASE_OUT, useAnimatedValue } from "../motion";
import { onboarding } from "../theme";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const LINE = "M 16 132 C 70 128, 108 118, 148 96 C 196 68, 236 42, 304 28";
const AREA =
  "M 16 132 C 70 128, 108 118, 148 96 C 196 68, 236 42, 304 28 L 304 160 L 16 160 Z";
const LENGTH = 340;

export function PotentialChart({
  d3,
  d7,
  d30,
}: {
  d3: string;
  d7: string;
  d30: string;
}) {
  const draw = useAnimatedValue(LENGTH);
  const fill = useAnimatedValue(0);

  useEffect(() => {
    Animated.timing(draw, {
      toValue: 0,
      duration: 1100,
      easing: EASE_OUT,
      useNativeDriver: false,
    }).start();
    Animated.timing(fill, {
      toValue: 1,
      duration: 900,
      delay: 180,
      easing: EASE_OUT,
      useNativeDriver: true,
    }).start();
  }, [draw, fill]);

  return (
    <View style={styles.card}>
      <Animated.View style={{ opacity: fill }}>
        <Svg width="100%" height={180} viewBox="0 0 320 180">
          <Defs>
            <LinearGradient id="peachArea" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={onboarding.peach} stopOpacity="0.45" />
              <Stop offset="1" stopColor={onboarding.peachSoft} stopOpacity="0.02" />
            </LinearGradient>
          </Defs>
          <Path d={AREA} fill="url(#peachArea)" />
          <Path d={LINE} stroke="#F3D2C4" strokeWidth={5} fill="none" />
          <AnimatedPath
            d={LINE}
            stroke={onboarding.peach}
            strokeWidth={5}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${LENGTH} ${LENGTH}`}
            strokeDashoffset={draw}
          />
        </Svg>
      </Animated.View>
      <View style={styles.axis}>
        <Text style={styles.tick}>{d3}</Text>
        <Text style={styles.tick}>{d7}</Text>
        <Text style={styles.tick}>{d30}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: onboarding.border,
    paddingTop: 12,
    paddingBottom: 10,
    backgroundColor: onboarding.canvas,
  },
  axis: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 18,
  },
  tick: { fontSize: 13, fontWeight: "600", color: onboarding.subtitle },
});
