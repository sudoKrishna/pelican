import { useEffect, useMemo } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from "react-native-svg";
import {
  daysToReachGoal,
  projectedWeightKg,
  type Goal,
  type WeightUnit,
} from "@pelican/shared";
import { displayWeightValue, formatWeight } from "../format";
import { EASE_OUT, useAnimatedValue } from "../motion";
import { onboarding } from "../theme";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const WIDTH = 320;
const HEIGHT = 180;
const LEFT = 44;
const RIGHT = 304;
const TOP = 22;
const BOTTOM = 148;

export function PotentialChart({
  currentKg,
  desiredKg,
  paceKgPerWeek,
  goal,
  unit,
  d3,
  d7,
  d30,
}: {
  currentKg: number;
  desiredKg: number;
  paceKgPerWeek: number;
  goal: Goal;
  unit: WeightUnit;
  d3: string;
  d7: string;
  d30: string;
}) {
  const draw = useAnimatedValue(420);
  const fill = useAnimatedValue(0);
  const targetKg = goal === "maintain" ? currentKg : desiredKg;
  const pace = goal === "maintain" ? 0.25 : Math.max(0.1, paceKgPerWeek);
  const horizon = Math.max(
    30,
    daysToReachGoal({
      currentKg,
      desiredKg: targetKg,
      paceKgPerWeek: pace,
      goal,
    }),
  );

  const model = useMemo(() => {
    const sampleDays = Array.from({ length: 25 }, (_, index) =>
      Math.round((horizon * index) / 24),
    );
    const weights = sampleDays.map((day) =>
      projectedWeightKg({
        currentKg,
        desiredKg: targetKg,
        paceKgPerWeek: pace,
        goal,
        day,
      }),
    );
    const minKg = Math.min(...weights, currentKg, targetKg);
    const maxKg = Math.max(...weights, currentKg, targetKg);
    const span = Math.max(0.4, maxKg - minKg);
    const xFor = (day: number) =>
      LEFT + ((RIGHT - LEFT) * Math.min(day, horizon)) / horizon;
    const yFor = (kg: number) =>
      TOP + ((maxKg - kg) / span) * (BOTTOM - TOP);
    const points = sampleDays.map((day, index) => ({
      x: xFor(day),
      y: yFor(weights[index] ?? currentKg),
    }));
    const line = points
      .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
      .join(" ");
    const last = points[points.length - 1];
    const first = points[0];
    const area =
      first && last
        ? `${line} L ${last.x.toFixed(1)} ${BOTTOM} L ${first.x.toFixed(1)} ${BOTTOM} Z`
        : "";
    const milestones = [3, 7, 30].map((day) => {
      const kg = projectedWeightKg({
        currentKg,
        desiredKg: targetKg,
        paceKgPerWeek: pace,
        goal,
        day,
      });
      return { day, kg, x: xFor(day), y: yFor(kg) };
    });
    return {
      line,
      area,
      milestones,
      startLabel: formatWeight(currentKg, unit),
      endLabel: formatWeight(targetKg, unit),
      axisTop: displayWeightValue(maxKg, unit).toFixed(1),
      axisBottom: displayWeightValue(minKg, unit).toFixed(1),
    };
  }, [currentKg, goal, horizon, pace, targetKg, unit]);

  useEffect(() => {
    draw.setValue(420);
    fill.setValue(0);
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
  }, [draw, fill, model.line]);

  return (
    <View style={styles.card}>
      <View style={styles.meta}>
        <Text style={styles.metaLabel}>{model.startLabel}</Text>
        <Text style={styles.metaLabel}>{model.endLabel}</Text>
      </View>
      <Animated.View style={{ opacity: fill }}>
        <Svg width="100%" height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
          <Defs>
            <LinearGradient id="peachArea" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={onboarding.peach} stopOpacity="0.45" />
              <Stop offset="1" stopColor={onboarding.peachSoft} stopOpacity="0.02" />
            </LinearGradient>
          </Defs>
          <Path d={`M ${LEFT} ${TOP} V ${BOTTOM} H ${RIGHT}`} stroke={onboarding.border} strokeWidth={1} fill="none" />
          {model.area ? <Path d={model.area} fill="url(#peachArea)" /> : null}
          <Path d={model.line} stroke="#F3D2C4" strokeWidth={4} fill="none" />
          <AnimatedPath
            d={model.line}
            stroke={onboarding.peach}
            strokeWidth={3}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="420 420"
            strokeDashoffset={draw}
          />
          {model.milestones.map((marker) => (
            <Circle
              key={marker.day}
              cx={marker.x}
              cy={marker.y}
              r={4}
              fill={onboarding.canvas}
              stroke={onboarding.ink}
              strokeWidth={1.5}
            />
          ))}
        </Svg>
      </Animated.View>
      <View style={styles.axisY}>
        <Text style={styles.tick}>{model.axisTop}</Text>
        <Text style={styles.tick}>{model.axisBottom}</Text>
      </View>
      <View style={styles.axis}>
        <Text style={styles.tick}>{d3}</Text>
        <Text style={styles.tick}>{d7}</Text>
        <Text style={styles.tick}>{d30}</Text>
      </View>
      <View style={styles.milestoneRow}>
        {model.milestones.map((marker) => (
          <Text key={marker.day} style={styles.milestone}>
            {formatWeight(marker.kg, unit)}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: "100%",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: onboarding.border,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: onboarding.canvas,
  },
  meta: {
    paddingHorizontal: 16,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  metaLabel: {
    fontSize: 13,
    fontWeight: "500",
    color: onboarding.subtitle,
  },
  axisY: {
    position: "absolute",
    left: 10,
    top: 52,
    bottom: 58,
    justifyContent: "space-between",
  },
  axis: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 18,
  },
  tick: { fontSize: 12, fontWeight: "400", color: onboarding.subtitle },
  milestoneRow: {
    marginTop: 6,
    paddingHorizontal: 18,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  milestone: {
    fontSize: 12,
    fontWeight: "500",
    color: onboarding.ink,
  },
});
