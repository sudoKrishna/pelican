import { useEffect, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import {
  FACE_SHAPE_LABELS,
  METRIC_KEYS,
  METRIC_LABELS,
  formatScore,
  type FaceScanResult,
} from "@pelican/shared";
import { hapticLight } from "../haptics";
import { EASE_OUT, useAnimatedValue } from "../motion";
import { useReduceMotion } from "../reduceMotion";
import { editorial } from "../theme";

export function FaceScanReveal({
  scan,
  continueLabel,
  onContinue,
  onOpenConcerns,
}: {
  scan: FaceScanResult;
  continueLabel: string;
  onContinue: () => void;
  onOpenConcerns?: () => void;
}) {
  const reduceMotion = useReduceMotion();
  const appear = useAnimatedValue(0);
  const [overall, setOverall] = useState(0);
  const [potential, setPotential] = useState(0);
  const shownOverall = reduceMotion ? scan.overall : overall;
  const shownPotential = reduceMotion ? scan.potential : potential;

  useEffect(() => {
    appear.setValue(0);
    Animated.timing(appear, {
      toValue: 1,
      duration: reduceMotion ? 180 : 420,
      easing: EASE_OUT,
      useNativeDriver: true,
    }).start();
  }, [appear, reduceMotion]);

  useEffect(() => {
    if (reduceMotion) {
      return;
    }
    const started = Date.now();
    const duration = 900;
    let frame = 0;
    const tick = () => {
      const t = Math.min(1, (Date.now() - started) / duration);
      const eased = 1 - (1 - t) ** 3;
      setOverall(scan.overall * eased);
      setPotential(scan.potential * eased);
      if (t < 1) {
        frame = requestAnimationFrame(tick);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [reduceMotion, scan.overall, scan.potential]);

  const translateY = appear.interpolate({
    inputRange: [0, 1],
    outputRange: [18, 0],
  });

  return (
    <Animated.View
      style={[
        styles.root,
        { opacity: appear, transform: [{ translateY }] },
      ]}
    >
      <Text style={styles.kicker}>Scan complete</Text>
      <Text style={styles.title}>Your scores</Text>
      <View style={styles.hero}>
        <View style={styles.heroCol}>
          <Text style={styles.heroLabel}>Overall</Text>
          <Text style={styles.heroValue}>{formatScore(shownOverall)}</Text>
        </View>
        <View style={styles.heroRule} />
        <View style={styles.heroCol}>
          <Text style={styles.heroLabel}>Potential</Text>
          <Text style={[styles.heroValue, styles.peach]}>{formatScore(shownPotential)}</Text>
        </View>
      </View>
      <Text style={styles.shape}>
        {FACE_SHAPE_LABELS[scan.faceShape]} face · {scan.bottleneckTitle}
      </Text>
      <View style={styles.bars}>
        {METRIC_KEYS.map((key, index) => (
          <MetricBar
            key={key}
            label={METRIC_LABELS[key]}
            value={scan[key]}
            delay={reduceMotion ? 0 : 80 * index}
            reduceMotion={reduceMotion}
          />
        ))}
      </View>
      {onOpenConcerns ? (
        <Pressable
          style={styles.secondary}
          onPress={() => {
            void hapticLight();
            onOpenConcerns();
          }}
        >
          <Text style={styles.secondaryLabel}>See concern map</Text>
        </Pressable>
      ) : null}
      <Pressable
        style={styles.cta}
        onPress={() => {
          void hapticLight();
          onContinue();
        }}
      >
        <Text style={styles.ctaLabel}>{continueLabel}</Text>
      </Pressable>
    </Animated.View>
  );
}

function MetricBar({
  label,
  value,
  delay,
  reduceMotion,
}: {
  label: string;
  value: number;
  delay: number;
  reduceMotion: boolean;
}) {
  const progress = useAnimatedValue(reduceMotion ? 1 : 0);
  const [trackWidth, setTrackWidth] = useState(0);
  const target = Math.max(0.08, Math.min(1, value / 10));

  useEffect(() => {
    progress.setValue(reduceMotion ? 1 : 0);
    Animated.timing(progress, {
      toValue: 1,
      duration: reduceMotion ? 120 : 640,
      delay,
      easing: EASE_OUT,
      useNativeDriver: true,
    }).start();
  }, [delay, progress, reduceMotion]);

  const scaleX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.001, target],
  });
  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [
      -trackWidth / 2,
      -(trackWidth * (1 - target)) / 2,
    ],
  });

  return (
    <View style={styles.barRow}>
      <View style={styles.barMeta}>
        <Text style={styles.barLabel}>{label}</Text>
        <Text style={styles.barScore}>{formatScore(value)}</Text>
      </View>
      <View
        style={styles.track}
        onLayout={(event) => {
          setTrackWidth(event.nativeEvent.layout.width);
        }}
      >
        <Animated.View
          style={[
            styles.fill,
            {
              transform: [{ translateX }, { scaleX }],
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 24, paddingBottom: 16, gap: 12 },
  kicker: {
    marginTop: 8,
    fontSize: 12,
    letterSpacing: 1.4,
    fontWeight: "600",
    color: editorial.muted,
    textTransform: "uppercase",
  },
  title: {
    fontSize: 32,
    fontWeight: "600",
    letterSpacing: -0.8,
    color: editorial.ink,
  },
  hero: {
    flexDirection: "row",
    backgroundColor: editorial.surface,
    borderRadius: 20,
    paddingVertical: 18,
    paddingHorizontal: 12,
    alignItems: "center",
  },
  heroCol: { flex: 1, alignItems: "center", gap: 4 },
  heroRule: { width: 1, height: 42, backgroundColor: editorial.hairline },
  heroLabel: {
    fontSize: 12,
    letterSpacing: 1.1,
    textTransform: "uppercase",
    color: editorial.muted,
    fontWeight: "600",
  },
  heroValue: {
    fontSize: 36,
    fontWeight: "600",
    letterSpacing: -1,
    color: editorial.ink,
  },
  peach: { color: editorial.peach },
  shape: { fontSize: 14, color: editorial.subtitle },
  bars: { gap: 10, flex: 1 },
  barRow: {
    backgroundColor: editorial.surface,
    borderRadius: 20,
    padding: 12,
    gap: 8,
  },
  barMeta: { flexDirection: "row", justifyContent: "space-between" },
  barLabel: { fontSize: 14, fontWeight: "600", color: editorial.ink },
  barScore: { fontSize: 14, fontWeight: "600", color: editorial.peach },
  track: {
    height: 6,
    borderRadius: 999,
    backgroundColor: editorial.hairline,
    overflow: "hidden",
  },
  fill: {
    height: 6,
    width: "100%",
    borderRadius: 999,
    backgroundColor: editorial.ink,
  },
  cta: {
    height: 52,
    borderRadius: 999,
    backgroundColor: editorial.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaLabel: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
  secondary: {
    height: 48,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: editorial.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryLabel: { color: editorial.ink, fontSize: 15, fontWeight: "600" },
});
