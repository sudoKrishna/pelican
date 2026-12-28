import { useEffect, useState } from "react";
import { Animated, Image, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { EASE_OUT, useAnimatedValue } from "../motion";
import { onboarding } from "../theme";
import pelicanLogo from "../../assets/pelican-logo.jpg";

export function PhoneMockup() {
  const scan = useAnimatedValue(0);
  const calories = useAnimatedValue(0);
  const [kcal, setKcal] = useState(420);
  const protein = useAnimatedValue(0.2);
  const carbs = useAnimatedValue(0.15);
  const fat = useAnimatedValue(0.1);
  const pulse = useAnimatedValue(0.92);

  useEffect(() => {
    const scanLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(scan, {
          toValue: 1,
          duration: 1800,
          easing: EASE_OUT,
          useNativeDriver: true,
        }),
        Animated.timing(scan, {
          toValue: 0,
          duration: 1800,
          easing: EASE_OUT,
          useNativeDriver: true,
        }),
      ]),
    );
    const calorieLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(calories, {
          toValue: 1,
          duration: 2200,
          useNativeDriver: false,
        }),
        Animated.delay(700),
        Animated.timing(calories, {
          toValue: 0,
          duration: 400,
          useNativeDriver: false,
        }),
      ]),
    );
    const macroLoop = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(protein, { toValue: 0.82, duration: 1400, useNativeDriver: false }),
          Animated.timing(protein, { toValue: 0.35, duration: 1400, useNativeDriver: false }),
        ]),
        Animated.sequence([
          Animated.timing(carbs, { toValue: 0.7, duration: 1600, useNativeDriver: false }),
          Animated.timing(carbs, { toValue: 0.28, duration: 1600, useNativeDriver: false }),
        ]),
        Animated.sequence([
          Animated.timing(fat, { toValue: 0.58, duration: 1800, useNativeDriver: false }),
          Animated.timing(fat, { toValue: 0.22, duration: 1800, useNativeDriver: false }),
        ]),
      ]),
    );
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.92, duration: 900, useNativeDriver: true }),
      ]),
    );
    const calorieId = calories.addListener(({ value }) => {
      setKcal(Math.round(420 + value * 192));
    });
    scanLoop.start();
    calorieLoop.start();
    macroLoop.start();
    pulseLoop.start();
    return () => {
      scanLoop.stop();
      calorieLoop.stop();
      macroLoop.stop();
      pulseLoop.stop();
      calories.removeListener(calorieId);
    };
  }, [calories, carbs, fat, protein, pulse, scan]);

  const scanY = scan.interpolate({
    inputRange: [0, 1],
    outputRange: [18, 168],
  });
  return (
    <Animated.View style={[styles.phone, { transform: [{ scale: pulse }] }]}>
      <View style={styles.notch} />
      <View style={styles.screen}>
        <View style={styles.topRow}>
          <Image source={pelicanLogo} style={styles.logo} />
          <Text style={styles.brand}>Pelican</Text>
          <Text style={styles.brandMeta}>Look</Text>
        </View>
        <View style={styles.viewfinder}>
          <LinearGradient
            colors={["#F6E4D8", "#F3C7B0", "#E8B089"]}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.plate} />
          <View style={styles.foodA} />
          <View style={styles.foodB} />
          <View style={styles.foodC} />
          <Animated.View style={[styles.scanLine, { transform: [{ translateY: scanY }] }]} />
          <View style={styles.cornerTL} />
          <View style={styles.cornerTR} />
          <View style={styles.cornerBL} />
          <View style={styles.cornerBR} />
        </View>
        <View style={styles.kcalRow}>
          <Text style={styles.kcal}>{kcal}</Text>
          <Text style={styles.kcalUnit}>kcal scanned</Text>
        </View>
        <MacroBar label="Protein" color="#111111" progress={protein} />
        <MacroBar label="Carbs" color={onboarding.peach} progress={carbs} />
        <MacroBar label="Fats" color="#C47A58" progress={fat} />
      </View>
    </Animated.View>
  );
}

function MacroBar({
  label,
  color,
  progress,
}: {
  label: string;
  color: string;
  progress: Animated.Value;
}) {
  const width = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });
  return (
    <View style={styles.macro}>
      <Text style={styles.macroLabel}>{label}</Text>
      <View style={styles.macroTrack}>
        <Animated.View style={[styles.macroFill, { width, backgroundColor: color }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  phone: {
    width: 228,
    height: 430,
    borderRadius: 36,
    backgroundColor: "#111111",
    padding: 10,
    shadowColor: "#000000",
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 16 },
    elevation: 10,
  },
  notch: {
    alignSelf: "center",
    width: 78,
    height: 16,
    borderRadius: 10,
    backgroundColor: "#000000",
    marginBottom: 8,
  },
  screen: {
    flex: 1,
    borderRadius: 28,
    backgroundColor: "#FFFFFF",
    padding: 12,
    overflow: "hidden",
  },
  topRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  logo: { width: 22, height: 22, borderRadius: 6 },
  brand: { fontSize: 14, fontWeight: "500", color: "#111111" },
  brandMeta: {
    marginLeft: "auto",
    fontSize: 11,
    fontWeight: "500",
    color: "#666666",
  },
  viewfinder: {
    height: 188,
    borderRadius: 18,
    overflow: "hidden",
    marginBottom: 12,
  },
  plate: {
    position: "absolute",
    width: 118,
    height: 118,
    borderRadius: 59,
    backgroundColor: "rgba(255,255,255,0.55)",
    alignSelf: "center",
    top: 34,
  },
  foodA: {
    position: "absolute",
    width: 46,
    height: 28,
    borderRadius: 16,
    backgroundColor: "#D96B4F",
    left: 58,
    top: 72,
  },
  foodB: {
    position: "absolute",
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#6FA36A",
    right: 62,
    top: 86,
  },
  foodC: {
    position: "absolute",
    width: 52,
    height: 18,
    borderRadius: 10,
    backgroundColor: "#F0D7A2",
    left: 78,
    top: 112,
  },
  scanLine: {
    position: "absolute",
    left: 12,
    right: 12,
    height: 2,
    backgroundColor: "#FFFFFF",
    shadowColor: "#FFFFFF",
    shadowOpacity: 0.9,
    shadowRadius: 8,
  },
  cornerTL: {
    position: "absolute",
    top: 10,
    left: 10,
    width: 18,
    height: 18,
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderColor: "#FFFFFF",
  },
  cornerTR: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 18,
    height: 18,
    borderTopWidth: 2,
    borderRightWidth: 2,
    borderColor: "#FFFFFF",
  },
  cornerBL: {
    position: "absolute",
    bottom: 10,
    left: 10,
    width: 18,
    height: 18,
    borderBottomWidth: 2,
    borderLeftWidth: 2,
    borderColor: "#FFFFFF",
  },
  cornerBR: {
    position: "absolute",
    bottom: 10,
    right: 10,
    width: 18,
    height: 18,
    borderBottomWidth: 2,
    borderRightWidth: 2,
    borderColor: "#FFFFFF",
  },
  kcalRow: { flexDirection: "row", alignItems: "flex-end", gap: 6, marginBottom: 10 },
  kcal: { fontSize: 28, fontWeight: "500", color: "#111111", letterSpacing: -0.8 },
  kcalUnit: { fontSize: 12, color: "#666666", marginBottom: 5, fontWeight: "400" },
  macro: { marginBottom: 8 },
  macroLabel: { fontSize: 11, fontWeight: "500", color: "#666666", marginBottom: 4 },
  macroTrack: {
    height: 7,
    borderRadius: 999,
    backgroundColor: "#F0F0F2",
    overflow: "hidden",
  },
  macroFill: { height: 7, borderRadius: 999 },
});
