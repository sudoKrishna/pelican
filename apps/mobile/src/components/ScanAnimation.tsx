import { useEffect, useMemo, useState } from "react";
import {
  Animated,
  Easing,
  Image,
  type ImageSourcePropType,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Circle, Ellipse, Path } from "react-native-svg";
import { hapticLight } from "../haptics";
import { useAnimatedValue } from "../motion";
import { useReduceMotion } from "../reduceMotion";
import { editorial } from "../theme";

export type ScanMode = "face" | "meal";

export const FACE_SCAN_STEPS = [
  "Mapping facial landmarks",
  "Measuring jawline and symmetry",
  "Analyzing skin texture",
  "Calculating potential",
] as const;

export const MEAL_SCAN_STEPS = [
  "Identifying foods",
  "Estimating portions",
  "Calculating calories and protein",
  "Checking sodium and bloat risk",
] as const;

export const SCAN_STEP_MS = 1100;
export const SCAN_MIN_MS = SCAN_STEP_MS * 4;

const MEAL_BOXES = [
  { top: "18%", left: "12%", width: "38%", height: "28%", label: "Item" },
  { top: "22%", left: "54%", width: "32%", height: "26%", label: "Side" },
  { top: "54%", left: "22%", width: "52%", height: "28%", label: "Plate" },
] as const;

const MEAL_DOTS = [
  { top: "28%", left: "28%" },
  { top: "34%", left: "68%" },
  { top: "66%", left: "46%" },
  { top: "48%", left: "18%" },
] as const;

export function scanStepsFor(mode: ScanMode): readonly string[] {
  return mode === "face" ? FACE_SCAN_STEPS : MEAL_SCAN_STEPS;
}

export function ScanAnimation({
  mode,
  photoUri,
  photoSource,
  running = true,
}: {
  mode: ScanMode;
  photoUri?: string | null;
  photoSource?: ImageSourcePropType;
  running?: boolean;
}) {
  const reduceMotion = useReduceMotion();
  const steps = scanStepsFor(mode);
  const [step, setStep] = useState(0);
  const [frameHeight, setFrameHeight] = useState(320);
  const sweep = useAnimatedValue(0);
  const fade = useAnimatedValue(0);
  const meshA = useAnimatedValue(0);
  const meshB = useAnimatedValue(0);
  const meshC = useAnimatedValue(0);
  const meshD = useAnimatedValue(0);
  const box0 = useAnimatedValue(0);
  const box1 = useAnimatedValue(0);
  const box2 = useAnimatedValue(0);
  const pulse = useAnimatedValue(0.45);
  const meshValues = useMemo(
    () => [meshA, meshB, meshC, meshD],
    [meshA, meshB, meshC, meshD],
  );
  const boxValues = useMemo(() => [box0, box1, box2], [box0, box1, box2]);

  useEffect(() => {
    fade.setValue(0);
    Animated.timing(fade, {
      toValue: 1,
      duration: reduceMotion ? 180 : 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [fade, reduceMotion]);

  useEffect(() => {
    if (!running) {
      return;
    }
    void hapticLight();
    const interval = setInterval(() => {
      setStep((current) => {
        const next = (current + 1) % steps.length;
        void hapticLight();
        return next;
      });
    }, reduceMotion ? 1400 : SCAN_STEP_MS);
    return () => {
      clearInterval(interval);
    };
  }, [reduceMotion, running, steps.length]);

  useEffect(() => {
    const targets = meshValues;
    targets.forEach((value, index) => {
      Animated.timing(value, {
        toValue: step >= index ? 1 : 0.12,
        duration: reduceMotion ? 160 : 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    });
    boxValues.forEach((value, index) => {
      Animated.spring(value, {
        toValue: step >= index ? 1 : 0,
        friction: 7,
        tension: 120,
        useNativeDriver: true,
      }).start();
    });
  }, [boxValues, meshValues, reduceMotion, step]);

  useEffect(() => {
    if (!running || reduceMotion) {
      sweep.setValue(0.42);
      pulse.setValue(1);
      return;
    }
    const sweepLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(sweep, {
          toValue: 1,
          duration: 1500,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(sweep, {
          toValue: 0,
          duration: 1500,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 700,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.4,
          duration: 700,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    sweepLoop.start();
    pulseLoop.start();
    return () => {
      sweepLoop.stop();
      pulseLoop.stop();
    };
  }, [pulse, reduceMotion, running, sweep]);

  const translateY = sweep.interpolate({
    inputRange: [0, 1],
    outputRange: [8, Math.max(24, frameHeight - 18)],
  });
  const status = steps[step] ?? steps[0] ?? "Scanning";

  return (
    <Animated.View style={[styles.root, { opacity: fade }]}>
      <View
        style={styles.frame}
        onLayout={(event) => {
          setFrameHeight(event.nativeEvent.layout.height);
        }}
      >
        {photoSource || photoUri ? (
          <Image
            source={photoSource ?? { uri: photoUri ?? "" }}
            style={styles.photo}
            fadeDuration={0}
          />
        ) : mode === "face" ? (
          <FaceSilhouette />
        ) : (
          <View style={styles.mealFallback}>
            <Text style={styles.mealFallbackLabel}>Meal photo</Text>
          </View>
        )}

        <View pointerEvents="none" style={styles.overlay}>
          {mode === "face" ? (
            <FaceMesh opacities={meshValues} />
          ) : (
            <MealDetections boxes={boxValues} pulse={pulse} reduceMotion={reduceMotion} />
          )}

          <Animated.View
            style={[
              styles.scanLineWrap,
              reduceMotion ? styles.scanLineStatic : { transform: [{ translateY }] },
            ]}
          >
            <LinearGradient
              colors={[
                "transparent",
                "rgba(240,138,93,0.18)",
                editorial.peach,
                "rgba(240,138,93,0.18)",
                "transparent",
              ]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={styles.scanLine}
            />
            <LinearGradient
              colors={["transparent", "rgba(240,138,93,0.28)", "transparent"]}
              style={styles.scanGlow}
            />
          </Animated.View>

          <View style={[styles.corner, styles.tl]} />
          <View style={[styles.corner, styles.tr]} />
          <View style={[styles.corner, styles.bl]} />
          <View style={[styles.corner, styles.br]} />
        </View>
      </View>

      <Text style={styles.kicker}>{mode === "face" ? "Face scan" : "Meal scan"}</Text>
      <Text style={styles.status}>{status}</Text>
      <View style={styles.dots}>
        {steps.map((label, index) => (
          <View
            key={label}
            style={[styles.dot, index === step ? styles.dotOn : null]}
          />
        ))}
      </View>
    </Animated.View>
  );
}

function FaceSilhouette() {
  return (
    <View style={styles.silhouette}>
      <Svg width="100%" height="100%" viewBox="0 0 240 320">
        <Ellipse
          cx="120"
          cy="148"
          rx="72"
          ry="96"
          stroke={editorial.hairline}
          strokeWidth="1.5"
          fill="#EFEFF1"
        />
        <Path
          d="M78 250 C92 286, 148 286, 162 250"
          stroke={editorial.hairline}
          strokeWidth="1.5"
          fill="none"
        />
      </Svg>
    </View>
  );
}

function FaceMesh({ opacities }: { opacities: Animated.Value[] }) {
  const [dots, jaw, features, lips] = opacities;
  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: dots }]}>
        <Svg width="100%" height="100%" viewBox="0 0 240 320">
          {FACE_DOTS.map(([cx, cy]) => (
            <Circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="2.1" fill={editorial.peach} />
          ))}
        </Svg>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: jaw }]}>
        <Svg width="100%" height="100%" viewBox="0 0 240 320">
          <Path
            d="M62 150 C64 214, 92 252, 120 258 C148 252, 176 214, 178 150"
            stroke={editorial.peach}
            strokeWidth="1.4"
            fill="none"
          />
        </Svg>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: features }]}>
        <Svg width="100%" height="100%" viewBox="0 0 240 320">
          <Path
            d="M84 132 C94 124, 108 124, 116 132"
            stroke="#FFFFFF"
            strokeWidth="1.3"
            fill="none"
          />
          <Path
            d="M124 132 C132 124, 146 124, 156 132"
            stroke="#FFFFFF"
            strokeWidth="1.3"
            fill="none"
          />
          <Path
            d="M120 136 L116 168 L124 168"
            stroke={editorial.peach}
            strokeWidth="1.3"
            fill="none"
          />
        </Svg>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: lips }]}>
        <Svg width="100%" height="100%" viewBox="0 0 240 320">
          <Path
            d="M98 196 C110 206, 130 206, 142 196 C130 202, 110 202, 98 196"
            stroke="#FFFFFF"
            strokeWidth="1.3"
            fill="none"
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

const FACE_DOTS: Array<[number, number]> = [
  [86, 132],
  [100, 128],
  [114, 132],
  [126, 132],
  [140, 128],
  [154, 132],
  [120, 148],
  [116, 168],
  [124, 168],
  [120, 180],
  [104, 196],
  [120, 200],
  [136, 196],
  [78, 168],
  [162, 168],
  [92, 214],
  [120, 248],
  [148, 214],
];

function MealDetections({
  boxes,
  pulse,
  reduceMotion,
}: {
  boxes: Animated.Value[];
  pulse: Animated.Value;
  reduceMotion: boolean;
}) {
  return (
    <View style={StyleSheet.absoluteFill}>
      {MEAL_BOXES.map((box, index) => {
        const progress = boxes[index] ?? boxes[0];
        if (!progress) {
          return null;
        }
        const scale = progress.interpolate({
          inputRange: [0, 1],
          outputRange: [0.86, 1],
        });
        return (
          <Animated.View
            key={box.label}
            style={[
              styles.detectBox,
              {
                top: box.top,
                left: box.left,
                width: box.width,
                height: box.height,
                opacity: progress,
                transform: [{ scale: reduceMotion ? 1 : scale }],
              },
            ]}
          >
            <Text style={styles.detectLabel}>{box.label}</Text>
          </Animated.View>
        );
      })}
      {MEAL_DOTS.map((dot) => (
        <Animated.View
          key={`${dot.top}-${dot.left}`}
          style={[
            styles.pulseDot,
            {
              top: dot.top,
              left: dot.left,
              opacity: pulse,
              transform: [{ scale: pulse }],
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: "center", gap: 10, width: "100%" },
  frame: {
    width: "100%",
    maxWidth: 320,
    aspectRatio: 3 / 4,
    borderRadius: 28,
    overflow: "hidden",
    backgroundColor: editorial.surface,
  },
  photo: { width: "100%", height: "100%" },
  overlay: { ...StyleSheet.absoluteFill },
  silhouette: {
    flex: 1,
    backgroundColor: editorial.surface,
  },
  mealFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: editorial.surface,
  },
  mealFallbackLabel: { color: editorial.muted, fontWeight: "500" },
  scanLineWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 28,
  },
  scanLineStatic: { top: "42%" },
  scanLine: { height: 2, width: "100%" },
  scanGlow: { height: 26, width: "100%", marginTop: -2 },
  corner: {
    position: "absolute",
    width: 22,
    height: 22,
    borderColor: editorial.peach,
  },
  tl: { top: 14, left: 14, borderTopWidth: 1.5, borderLeftWidth: 1.5 },
  tr: { top: 14, right: 14, borderTopWidth: 1.5, borderRightWidth: 1.5 },
  bl: { bottom: 14, left: 14, borderBottomWidth: 1.5, borderLeftWidth: 1.5 },
  br: { bottom: 14, right: 14, borderBottomWidth: 1.5, borderRightWidth: 1.5 },
  kicker: {
    marginTop: 6,
    fontSize: 11,
    letterSpacing: 1.3,
    fontWeight: "500",
    color: editorial.muted,
    textTransform: "uppercase",
  },
  status: {
    fontSize: 18,
    fontWeight: "500",
    letterSpacing: -0.3,
    color: editorial.ink,
    textAlign: "center",
  },
  dots: { flexDirection: "row", gap: 6, marginTop: 2 },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 999,
    backgroundColor: editorial.hairline,
  },
  dotOn: { backgroundColor: editorial.peach, width: 16 },
  detectBox: {
    position: "absolute",
    borderWidth: 1.4,
    borderColor: editorial.peach,
    borderRadius: 10,
    backgroundColor: "rgba(240,138,93,0.08)",
  },
  detectLabel: {
    position: "absolute",
    top: -9,
    left: 8,
    paddingHorizontal: 6,
    backgroundColor: editorial.peach,
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "500",
    borderRadius: 999,
  },
  pulseDot: {
    position: "absolute",
    width: 10,
    height: 10,
    marginLeft: -5,
    marginTop: -5,
    borderRadius: 999,
    backgroundColor: editorial.peach,
  },
});
