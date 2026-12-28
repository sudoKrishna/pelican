import { useAnimatedValue } from "../motion";
import { useEffect } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

export function AnimatedBackdrop() {
  const driftA = useAnimatedValue(0);
  const driftB = useAnimatedValue(0);
  const glow = useAnimatedValue(0.45);

  useEffect(() => {
    const loopA = Animated.loop(
      Animated.sequence([
        Animated.timing(driftA, {
          toValue: 1,
          duration: 7200,
          useNativeDriver: true,
        }),
        Animated.timing(driftA, {
          toValue: 0,
          duration: 7200,
          useNativeDriver: true,
        }),
      ]),
    );
    const loopB = Animated.loop(
      Animated.sequence([
        Animated.timing(driftB, {
          toValue: 1,
          duration: 9400,
          useNativeDriver: true,
        }),
        Animated.timing(driftB, {
          toValue: 0,
          duration: 9400,
          useNativeDriver: true,
        }),
      ]),
    );
    const loopGlow = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, {
          toValue: 0.85,
          duration: 3200,
          useNativeDriver: true,
        }),
        Animated.timing(glow, {
          toValue: 0.45,
          duration: 3200,
          useNativeDriver: true,
        }),
      ]),
    );
    loopA.start();
    loopB.start();
    loopGlow.start();
    return () => {
      loopA.stop();
      loopB.stop();
      loopGlow.stop();
    };
  }, [driftA, driftB, glow]);

  const orbA = {
    transform: [
      {
        translateX: driftA.interpolate({
          inputRange: [0, 1],
          outputRange: [-24, 28],
        }),
      },
      {
        translateY: driftA.interpolate({
          inputRange: [0, 1],
          outputRange: [12, -30],
        }),
      },
      {
        scale: driftA.interpolate({
          inputRange: [0, 1],
          outputRange: [1, 1.12],
        }),
      },
    ],
  };
  const orbB = {
    transform: [
      {
        translateX: driftB.interpolate({
          inputRange: [0, 1],
          outputRange: [18, -22],
        }),
      },
      {
        translateY: driftB.interpolate({
          inputRange: [0, 1],
          outputRange: [-16, 24],
        }),
      },
    ],
  };

  return (
    <View style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={["#050508", "#0B1020", "#050508"]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <Animated.View style={[styles.orb, styles.orbBlue, orbA, { opacity: glow }]} />
      <Animated.View style={[styles.orb, styles.orbIce, orbB]} />
      <LinearGradient
        colors={["transparent", "rgba(5,5,8,0.55)", "#050508"]}
        style={styles.fade}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  orb: {
    position: "absolute",
    borderRadius: 999,
  },
  orbBlue: {
    width: 280,
    height: 280,
    right: -70,
    top: 80,
    backgroundColor: "rgba(10, 80, 255, 0.28)",
  },
  orbIce: {
    width: 220,
    height: 220,
    left: -60,
    bottom: 160,
    backgroundColor: "rgba(180, 210, 255, 0.12)",
  },
  fade: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 280,
  },
});
