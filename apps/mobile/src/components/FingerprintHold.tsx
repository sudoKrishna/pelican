import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { hapticLight, hapticMedium, hapticSuccess } from "../haptics";
import { springTo, useAnimatedValue } from "../motion";

const SIZE = 168;
const STROKE = 8;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export function FingerprintHold({
  hint,
  committedLabel,
  onProgress,
  onCommitted,
}: {
  hint: string;
  committedLabel: string;
  onProgress: (value: number) => void;
  onCommitted: () => void;
}) {
  const progress = useAnimatedValue(0);
  const rippleA = useAnimatedValue(0);
  const rippleB = useAnimatedValue(0);
  const burst = useAnimatedValue(0);
  const [committed, setCommitted] = useState(false);
  const pulseMarks = useRef(new Set<number>());

  useEffect(() => {
    const id = progress.addListener(({ value }) => {
      onProgress(value);
      if (value > 0.33 && !pulseMarks.current.has(1)) {
        pulseMarks.current.add(1);
        void hapticLight();
      }
      if (value > 0.66 && !pulseMarks.current.has(2)) {
        pulseMarks.current.add(2);
        void hapticMedium();
      }
    });
    return () => {
      progress.removeListener(id);
    };
  }, [onProgress, progress]);

  function startRipples() {
    rippleA.setValue(0);
    rippleB.setValue(0);
    Animated.loop(
      Animated.timing(rippleA, {
        toValue: 1,
        duration: 900,
        useNativeDriver: true,
      }),
    ).start();
    Animated.loop(
      Animated.sequence([
        Animated.delay(280),
        Animated.timing(rippleB, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
      ]),
    ).start();
  }

  function stopRipples() {
    rippleA.stopAnimation();
    rippleB.stopAnimation();
    rippleA.setValue(0);
    rippleB.setValue(0);
  }

  function finish() {
    setCommitted(true);
    stopRipples();
    void hapticSuccess();
    burst.setValue(0);
    Animated.sequence([springTo(burst, 1.12), springTo(burst, 1)]).start();
    setTimeout(onCommitted, 980);
  }

  function onPressIn() {
    if (committed) {
      return;
    }
    pulseMarks.current = new Set();
    startRipples();
    Animated.timing(progress, {
      toValue: 1,
      duration: 1400,
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished) {
        finish();
      }
    });
  }

  function onPressOut() {
    if (committed) {
      return;
    }
    progress.stopAnimation();
    stopRipples();
    Animated.spring(progress, {
      toValue: 0,
      friction: 7,
      tension: 80,
      useNativeDriver: false,
    }).start();
    onProgress(0);
  }

  const dashOffset = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [CIRCUMFERENCE, 0],
  });

  return (
    <View style={styles.wrap}>
      <Animated.View
        style={[
          styles.ripple,
          {
            opacity: rippleA.interpolate({
              inputRange: [0, 1],
              outputRange: [0.35, 0],
            }),
            transform: [
              {
                scale: rippleA.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 1.55],
                }),
              },
            ],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.ripple,
          {
            opacity: rippleB.interpolate({
              inputRange: [0, 1],
              outputRange: [0.28, 0],
            }),
            transform: [
              {
                scale: rippleB.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 1.8],
                }),
              },
            ],
          },
        ]}
      />
      <Pressable onPressIn={onPressIn} onPressOut={onPressOut}>
        <View style={styles.target}>
          <Svg width={SIZE} height={SIZE}>
            <Circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              stroke="rgba(255,255,255,0.16)"
              strokeWidth={STROKE}
              fill="none"
            />
            <AnimatedCircle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              stroke="#F5F5F7"
              strokeWidth={STROKE}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
              strokeDashoffset={dashOffset}
              transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
            />
            <Path
              d="M84 46c-18 2-32 16-34 34M84 58c-12 2-22 12-23 24M84 70c-6 1-11 6-12 13M84 40c22 1 40 16 43 38M84 52c16 1 28 12 30 28M84 64c9 1 16 8 17 17M62 92c2 16 12 28 22 34M106 92c-2 16-12 28-22 34M70 108c4 10 10 16 14 18M98 108c-4 10-10 16-14 18"
              stroke="#F5F5F7"
              strokeWidth={3}
              fill="none"
              strokeLinecap="round"
            />
          </Svg>
        </View>
      </Pressable>
      {committed ? (
        <Animated.View style={[styles.success, { transform: [{ scale: burst }] }]}>
          <Text style={styles.successMark}>✓</Text>
          <Text style={styles.successLabel}>{committedLabel}</Text>
        </Animated.View>
      ) : (
        <Text style={styles.hint}>{hint}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 280,
  },
  target: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  ripple: {
    position: "absolute",
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.35)",
  },
  hint: {
    marginTop: 22,
    color: "rgba(255,255,255,0.72)",
    fontSize: 15,
    fontWeight: "600",
  },
  success: {
    marginTop: 22,
    alignItems: "center",
    gap: 8,
  },
  successMark: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: "hidden",
    textAlign: "center",
    lineHeight: 44,
    backgroundColor: "#30D158",
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "800",
  },
  successLabel: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: -0.4,
  },
});
