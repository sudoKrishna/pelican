import { useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  pickNextUp,
  waterTargetMl,
  type CustomPlan,
  type FaceScanResult,
  type OnboardingAnswers,
} from "@pelican/shared";
import { FoodThumb } from "../components/FoodThumb";
import { Glyph } from "../components/Glyph";
import { hapticLight } from "../haptics";
import {
  buildDailyChecklist,
  currentStreak,
  type DrillId,
} from "../protocol";
import type { DailyState } from "../storage";
import { todayKey } from "../storage";
import { editorial } from "../theme";
import pelicanLogo from "../../assets/pelican-logo.jpg";

export function TodayTab({
  answers,
  plan,
  scan,
  daily,
  scans,
  onToggle,
  onAddWater,
  onLogMeal,
  onOpenScan,
  onOpenPlan,
  onOpenRoutine,
  onOpenProfile,
  onStartDrill,
}: {
  answers: OnboardingAnswers;
  plan: CustomPlan;
  scan: FaceScanResult;
  daily: DailyState;
  scans: FaceScanResult[];
  onToggle: (id: string) => void;
  onAddWater: () => void;
  onLogMeal: () => void;
  onOpenScan: () => void;
  onOpenPlan: () => void;
  onOpenRoutine: () => void;
  onOpenProfile: () => void;
  onStartDrill: (id: DrillId) => void;
}) {
  const [seeAll, setSeeAll] = useState(false);
  const [now] = useState(() => Date.now());
  const [hour] = useState(() => new Date().getHours());
  const checklist = buildDailyChecklist(answers);
  const steps = checklist.slice(0, 5);
  const done = steps.filter((item) => daily.checklist[item.id]).length;
  const waterTarget = waterTargetMl(answers.waterBand);
  const streak = currentStreak(daily.completedDays, todayKey());
  const realScans = scans.filter((item) => Boolean(item.frontUri) || Boolean(item.id));
  const latestReal = realScans[realScans.length - 1];
  const daysSinceScan = latestReal
    ? Math.floor((now - new Date(latestReal.scannedAt).getTime()) / 86_400_000)
    : null;
  const next = pickNextUp({
    hasRealScan: realScans.length > 0,
    daysSinceScan,
    hour,
    mealsLogged: daily.meals.length,
    waterMl: daily.waterMl,
    waterTargetMl: waterTarget,
    drillDone: Boolean(daily.checklist["morning-depuff"] || daily.checklist["night-jaw"]),
    drillTitle: "Morning de-puff",
    routineRemaining: checklist.filter((item) => !daily.checklist[item.id]).length,
  });

  function runNext() {
    void hapticLight();
    if (next.action === "first-scan" || next.action === "rescan") onOpenScan();
    else if (next.action === "drill") onStartDrill("lymphatic");
    else if (next.action === "lunch") onLogMeal();
    else if (next.action === "water") onAddWater();
    else onOpenRoutine();
  }

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <View>
          <Text style={styles.kicker}>Home</Text>
          <Text style={styles.title}>Today</Text>
        </View>
        <Pressable style={styles.avatar} onPress={onOpenProfile}>
          <Image source={pelicanLogo} style={styles.avatarImage} />
        </Pressable>
      </View>

      <View style={styles.hero}>
        <View style={styles.heroIcon}>
          <Glyph
            name={
              next.action === "lunch"
                ? "camera"
                : next.action === "water"
                  ? "droplet"
                  : next.action === "drill"
                    ? "play"
                    : "aperture"
            }
            size={28}
          />
        </View>
        <Text style={styles.kicker}>Next up</Text>
        <Text style={styles.heroTitle}>{next.title}</Text>
        <Text style={styles.heroDetail}>{next.detail}</Text>
        <Pressable style={styles.cta} onPress={runNext}>
          <Text style={styles.ctaLabel}>{next.cta}</Text>
        </Pressable>
      </View>

      <View style={styles.sectionHead}>
        <Glyph name="check-circle" size={16} />
        <Text style={styles.section}>Today's steps</Text>
        <Text style={styles.progress}>
          {done}/{steps.length}
        </Text>
      </View>
      {steps.map((item) => {
        const checked = Boolean(daily.checklist[item.id]);
        return (
          <Pressable
            key={item.id}
            style={styles.step}
            onPress={() => onToggle(item.id)}
          >
            <View style={[styles.box, checked ? styles.boxOn : null]}>
              {checked ? <Glyph name="check" size={14} color="#FFFFFF" /> : null}
            </View>
            <Text style={styles.stepTitle}>{item.title}</Text>
          </Pressable>
        );
      })}

      <View style={styles.tiles}>
        <Pressable style={styles.tile} onPress={onOpenPlan}>
          <FoodThumb iconKey="dal-rice-bowl" size={44} />
          <Text style={styles.tileLabel}>Meal plan</Text>
        </Pressable>
        <Pressable style={styles.tile} onPress={onAddWater}>
          <FoodThumb iconKey="water-glass" size={44} />
          <Text style={styles.tileLabel}>
            {Math.round(daily.waterMl)} / {waterTarget} ml
          </Text>
        </Pressable>
        <View style={styles.tile}>
          <Glyph name="zap" size={22} />
          <Text style={styles.tileLabel}>{streak} day streak</Text>
        </View>
      </View>

      <Pressable onPress={() => setSeeAll((value) => !value)}>
        <Text style={styles.seeAll}>{seeAll ? "Hide details" : "See all"}</Text>
      </Pressable>
      {seeAll ? (
        <View style={styles.details}>
          <Text style={styles.detailLine}>
            {plan.dailyCalories} kcal · {plan.proteinGrams}g protein
          </Text>
          <Text style={styles.detailLine}>
            Score {scan.overall.toFixed(1)} · {scan.bottleneckTitle}
          </Text>
          {daily.meals.map((meal) => (
            <Text key={meal.id} style={styles.detailLine}>
              {meal.label} · {meal.calories} kcal
            </Text>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 32, gap: 14 },
  header: {
    paddingTop: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  kicker: {
    fontSize: 12,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: editorial.muted,
    fontWeight: "500",
  },
  title: { fontSize: 32, fontWeight: "500", letterSpacing: -0.8, color: editorial.ink },
  avatar: { width: 44, height: 44, borderRadius: 22, overflow: "hidden" },
  avatarImage: { width: 44, height: 44 },
  hero: {
    backgroundColor: editorial.surface,
    borderRadius: 22,
    padding: 20,
    gap: 8,
  },
  heroIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  heroTitle: { fontSize: 26, fontWeight: "500", letterSpacing: -0.6, color: editorial.ink },
  heroDetail: { fontSize: 15, lineHeight: 21, color: editorial.subtitle },
  cta: {
    marginTop: 6,
    height: 52,
    borderRadius: 999,
    backgroundColor: editorial.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaLabel: { color: "#FFFFFF", fontSize: 16, fontWeight: "500" },
  sectionHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  section: { flex: 1, fontSize: 16, fontWeight: "500", color: editorial.ink },
  progress: { fontSize: 13, color: editorial.muted },
  step: {
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: editorial.surface,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  box: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: editorial.hairline,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  boxOn: { backgroundColor: editorial.ink, borderColor: editorial.ink },
  stepTitle: { flex: 1, fontSize: 15, fontWeight: "500", color: editorial.ink },
  tiles: { flexDirection: "row", gap: 8 },
  tile: {
    flex: 1,
    minHeight: 92,
    borderRadius: 16,
    backgroundColor: editorial.surface,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    padding: 8,
  },
  tileLabel: { fontSize: 12, fontWeight: "500", color: editorial.ink, textAlign: "center" },
  seeAll: { textAlign: "center", color: editorial.subtitle, fontSize: 14, paddingVertical: 8 },
  details: { gap: 6 },
  detailLine: { fontSize: 13, color: editorial.subtitle },
});
