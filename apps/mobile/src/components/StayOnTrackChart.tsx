import { useEffect } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { EASE_OUT, useAnimatedValue } from "../motion";
import { onboarding } from "../theme";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const TRADITIONAL = "M 18 42 C 70 48, 96 118, 148 128 C 196 136, 230 78, 302 52";
const PELICAN = "M 18 42 C 78 58, 128 96, 176 118 C 220 136, 258 138, 302 136";
const LENGTH = 360;

export function StayOnTrackChart({
  traditionalLabel,
  pelicanLabel,
  month1,
  month6,
  weightLabel,
}: {
  traditionalLabel: string;
  pelicanLabel: string;
  month1: string;
  month6: string;
  weightLabel: string;
}) {
  const draw = useAnimatedValue(LENGTH);

  useEffect(() => {
    Animated.timing(draw, {
      toValue: 0,
      duration: 1200,
      easing: EASE_OUT,
      useNativeDriver: false,
    }).start();
  }, [draw]);

  return (
    <View style={styles.card}>
      <Text style={styles.axisTitle}>{weightLabel}</Text>
      <Svg width="100%" height={180} viewBox="0 0 320 180">
        <Path d="M 18 150 H 302" stroke={onboarding.border} strokeWidth={1} />
        <Path
          d={TRADITIONAL}
          stroke="#F0C2C2"
          strokeWidth={4}
          fill="none"
          strokeLinecap="round"
        />
        <AnimatedPath
          d={TRADITIONAL}
          stroke="#E24B4B"
          strokeWidth={4}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${LENGTH} ${LENGTH}`}
          strokeDashoffset={draw}
        />
        <Path
          d={PELICAN}
          stroke="#D9D9D9"
          strokeWidth={4}
          fill="none"
          strokeLinecap="round"
        />
        <AnimatedPath
          d={PELICAN}
          stroke={onboarding.ink}
          strokeWidth={4}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${LENGTH} ${LENGTH}`}
          strokeDashoffset={draw}
        />
      </Svg>
      <View style={styles.months}>
        <Text style={styles.month}>{month1}</Text>
        <Text style={styles.month}>{month6}</Text>
      </View>
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: "#E24B4B" }]} />
          <Text style={styles.legendLabel}>{traditionalLabel}</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: onboarding.ink }]} />
          <Text style={styles.legendLabel}>{pelicanLabel}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: onboarding.border,
    padding: 16,
    backgroundColor: onboarding.canvas,
  },
  axisTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: onboarding.subtitle,
    marginBottom: 4,
  },
  months: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 8,
  },
  month: { fontSize: 12, color: onboarding.muted, fontWeight: "600" },
  legend: { marginTop: 14, gap: 8 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 8 },
  swatch: { width: 18, height: 4, borderRadius: 2 },
  legendLabel: { fontSize: 14, fontWeight: "600", color: onboarding.ink },
});
