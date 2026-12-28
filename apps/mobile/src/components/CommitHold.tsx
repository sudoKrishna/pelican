import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import {
  hapticHeavy,
  hapticLight,
  hapticMedium,
  hapticSuccess,
} from "../haptics";
import { springTo, useAnimatedValue } from "../motion";
import { onboarding } from "../theme";
import { ConfettiBurst } from "./ConfettiBurst";

const SIZE = 168;
const STROKE = 8;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export function CommitHold({
  holdLabel,
  keepHolding,
  almostThere,
  committedLabel,
  onProgress,
  onCommitted,
}: {
  holdLabel: string;
  keepHolding: string;
  almostThere: string;
  committedLabel: string;
  onProgress: (value: number) => void;
  onCommitted: () => void;
}) {
  const progress = useAnimatedValue(0);
  const burst = useAnimatedValue(1);
  const [committed, setCommitted] = useState(false);
  const [hint, setHint] = useState(holdLabel);
  const [dark, setDark] = useState(false);
  const marks = useRef(new Set<number>());

  useEffect(() => {
    const id = progress.addListener(({ value }) => {
      onProgress(value);
      setDark(value > 0.45);
      if (value > 0.28 && value < 0.7) {
        setHint(keepHolding);
      }
      if (value >= 0.7 && value < 1) {
        setHint(almostThere);
      }
      if (value > 0.25 && !marks.current.has(1)) {
        marks.current.add(1);
        void hapticLight();
      }
      if (value > 0.5 && !marks.current.has(2)) {
        marks.current.add(2);
        void hapticMedium();
      }
      if (value > 0.78 && !marks.current.has(3)) {
        marks.current.add(3);
        void hapticHeavy();
      }
    });
    return () => {
      progress.removeListener(id);
    };
  }, [almostThere, keepHolding, onProgress, progress]);

  function finish() {
    setCommitted(true);
    setHint(committedLabel);
    void hapticSuccess();
    burst.setValue(0.86);
    Animated.sequence([springTo(burst, 1.08), springTo(burst, 1)]).start();
    setTimeout(onCommitted, 1200);
  }

  function onPressIn() {
    if (committed) {
      return;
    }
    marks.current = new Set();
    Animated.timing(progress, {
      toValue: 1,
      duration: 1600,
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
    Animated.spring(progress, {
      toValue: 0,
      friction: 7,
      tension: 80,
      useNativeDriver: false,
    }).start();
    onProgress(0);
    setDark(false);
    setHint(holdLabel);
  }

  const dashOffset = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [CIRCUMFERENCE, 0],
  });

  return (
    <View style={styles.wrap}>
      <ConfettiBurst active={committed} />
      <Pressable onPressIn={onPressIn} onPressOut={onPressOut}>
        <Animated.View style={[styles.target, { transform: [{ scale: burst }] }]}>
          <Svg width={SIZE} height={SIZE}>
            <Circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              stroke="rgba(255,255,255,0.22)"
              strokeWidth={STROKE}
              fill="none"
            />
            <AnimatedCircle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              stroke="#FFFFFF"
              strokeWidth={STROKE}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
              strokeDashoffset={dashOffset}
              transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
            />
          </Svg>
          <View style={styles.core} />
        </Animated.View>
      </Pressable>
      <Text style={[styles.hint, dark || committed ? styles.hintDark : null]}>
        {committed ? committedLabel : hint}
      </Text>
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
    alignItems: "center",
    justifyContent: "center",
  },
  core: {
    position: "absolute",
    width: 118,
    height: 118,
    borderRadius: 59,
    backgroundColor: onboarding.ink,
  },
  hint: {
    marginTop: 22,
    color: onboarding.subtitle,
    fontSize: 15,
    fontWeight: "600",
    textAlign: "center",
  },
  hintDark: {
    color: "#FFFFFF",
  },
});
