import { useMemo, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View, type ImageSourcePropType } from "react-native";
import type { CustomPlan, FaceScanResult, OnboardingAnswers } from "@pelican/shared";
import { FoodThumb } from "../components/FoodThumb";
import { Card, CountUp, PressScale, Ring } from "../components/ui";
import { hapticLight } from "../haptics";
import { MACRO_ICONS } from "../foodIcons";
import type { DrillId } from "../protocol";
import type { DailyState } from "../storage";
import { todayKey } from "../storage";
import { tokens } from "../theme";
import pelicanLogo from "../../assets/pelican-logo.jpg";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

function weekDays(anchor: Date) {
  const start = new Date(anchor);
  start.setDate(anchor.getDate() - anchor.getDay());
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return date;
  });
}

function mealIcon(label: string) {
  const value = label.toLowerCase();
  if (value.includes("roti") || value.includes("poori")) return "roti" as const;
  if (value.includes("rice") || value.includes("dal")) return "dal-rice-bowl" as const;
  if (value.includes("egg")) return "eggs" as const;
  if (value.includes("paneer")) return "paneer-tofu" as const;
  return "salad" as const;
}

export function TodayTab({
  plan,
  daily,
  onAddWater,
  onOpenPlan,
  onOpenCoach,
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
  onOpenCoach: () => void;
  onStartDrill: (id: DrillId) => void;
}) {
  const today = todayKey();
  const [selected, setSelected] = useState(today);
  const days = useMemo(() => weekDays(new Date()), []);
  const kcalLeft = Math.max(0, plan.dailyCalories - daily.calories);
  const calorieProgress = plan.dailyCalories > 0 ? daily.calories / plan.dailyCalories : 0;
  const proteinLeft = Math.max(0, plan.proteinGrams - daily.protein);
  const carbShare = plan.dailyCalories > 0 ? daily.calories / plan.dailyCalories : 0;
  const viewingToday = selected === today;

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.brand}>
        <Image source={pelicanLogo} style={styles.logo} />
        <Text style={styles.wordmark}>Pelican</Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.week}>
        {days.map((date) => {
          const key = todayKey(date);
          const active = key === selected;
          return (
            <Pressable
              key={key}
              onPress={() => {
                void hapticLight();
                setSelected(key);
              }}
              style={[styles.day, active ? styles.dayOn : null]}
            >
              <Text style={[styles.dayName, active ? styles.dayNameOn : null]}>
                {WEEKDAYS[date.getDay()]}
              </Text>
              <Text style={[styles.dayNum, active ? styles.dayNumOn : null]}>{date.getDate()}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Card style={styles.hero}>
        <View style={{ flex: 1 }}>
          <CountUp value={viewingToday ? kcalLeft : plan.dailyCalories} style={styles.kcal} />
          <Text style={styles.kcalLabel}>kcal left</Text>
        </View>
        <Ring progress={viewingToday ? calorieProgress : 0} size={118} stroke={10}>
          <Text style={styles.ringHint}>{Math.round((viewingToday ? calorieProgress : 0) * 100)}%</Text>
        </Ring>
      </Card>

      <View style={styles.macros}>
        <MacroCard
          label="Protein"
          value={viewingToday ? proteinLeft : plan.proteinGrams}
          unit="g left"
          progress={plan.proteinGrams ? daily.protein / plan.proteinGrams : 0}
          color={tokens.color.protein}
          icon={MACRO_ICONS.protein}
        />
        <MacroCard
          label="Carbs"
          value={plan.carbGrams}
          unit="g target"
          progress={viewingToday ? carbShare : 0}
          color={tokens.color.carbs}
          icon={MACRO_ICONS.carbs}
        />
        <MacroCard
          label="Fats"
          value={plan.fatGrams}
          unit="g target"
          progress={viewingToday ? carbShare : 0}
          color={tokens.color.fats}
          icon={MACRO_ICONS.fats}
        />
      </View>

      <PressScale onPress={onOpenCoach}>
        <Card style={styles.coachCard}>
          <Text style={styles.section}>Coach</Text>
          <Text style={styles.coachCopy}>Ask about today’s plate, scan, or routine.</Text>
        </Card>
      </PressScale>

      <View style={styles.sectionRow}>
        <Text style={styles.section}>Recently uploaded</Text>
        <Pressable onPress={onOpenPlan}>
          <Text style={styles.link}>Meal plan</Text>
        </Pressable>
      </View>

      {!viewingToday || daily.meals.length === 0 ? (
        <Card style={styles.empty}>
          <Text style={styles.emptyTitle}>Tap + to add your first meal of the day</Text>
          <View style={styles.skeleton} />
          <View style={[styles.skeleton, { width: "62%" }]} />
          <View style={[styles.skeleton, { width: "44%" }]} />
        </Card>
      ) : (
        daily.meals.map((meal) => (
          <Card key={meal.id} style={styles.meal}>
            <View style={styles.mealArt}>
              <FoodThumb iconKey={mealIcon(meal.label)} size={72} />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.mealName}>{meal.label}</Text>
              <Text style={styles.mealKcal}>{meal.calories} kcal</Text>
              <Text style={styles.mealMeta}>
                {meal.protein}g protein · {new Date(meal.loggedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
              </Text>
            </View>
          </Card>
        ))
      )}

      <PressScale onPress={onAddWater}>
        <Card style={styles.water}>
          <FoodThumb iconKey="water-glass" size={44} />
          <Text style={styles.waterLabel}>{Math.round(daily.waterMl)} ml water</Text>
        </Card>
      </PressScale>
    </ScrollView>
  );
}

function MacroCard({
  label,
  value,
  unit,
  progress,
  color,
  icon,
}: {
  label: string;
  value: number;
  unit: string;
  progress: number;
  color: string;
  icon: ImageSourcePropType;
}) {
  return (
    <Card style={styles.macro}>
      <Image source={icon} style={styles.macroIcon} />
      <Ring progress={progress} size={42} stroke={4} color={color} />
      <Text style={styles.macroValue}>{Math.round(value)}</Text>
      <Text style={styles.macroLabel}>
        {label} · {unit}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 28, gap: 14 },
  brand: { flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 8 },
  logo: { width: 36, height: 36, borderRadius: 12 },
  wordmark: { fontSize: 22, fontWeight: "700", color: tokens.color.ink, letterSpacing: -0.4 },
  week: { gap: 8, paddingVertical: 4 },
  day: {
    width: 46,
    height: 64,
    borderRadius: 18,
    backgroundColor: tokens.color.card,
    alignItems: "center",
    justifyContent: "center",
    ...tokens.shadow.card,
  },
  dayOn: { backgroundColor: tokens.color.ink },
  dayName: { fontSize: 11, color: tokens.color.muted, fontWeight: "600" },
  dayNameOn: { color: "#FFFFFF" },
  dayNum: { fontSize: 16, color: tokens.color.ink, fontWeight: "700" },
  dayNumOn: { color: "#FFFFFF" },
  hero: { flexDirection: "row", alignItems: "center", paddingVertical: 18 },
  kcal: { fontSize: 44, fontWeight: "700", color: tokens.color.ink, letterSpacing: -1.4 },
  kcalLabel: { fontSize: 15, color: tokens.color.secondary, marginTop: 2 },
  ringHint: { fontSize: 13, fontWeight: "600", color: tokens.color.ink },
  macros: { flexDirection: "row", gap: 8 },
  macro: { flex: 1, alignItems: "center", gap: 6, paddingVertical: 12, paddingHorizontal: 6 },
  macroIcon: { width: 36, height: 36, borderRadius: 12 },
  macroValue: { fontSize: 18, fontWeight: "700", color: tokens.color.ink },
  macroLabel: { fontSize: 10, color: tokens.color.secondary, textAlign: "center" },
  coachCard: { gap: 4 },
  coachCopy: { fontSize: 14, color: tokens.color.secondary },
  sectionRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  section: { fontSize: 18, fontWeight: "700", color: tokens.color.ink },
  link: { fontSize: 13, color: tokens.color.secondary, fontWeight: "600" },
  empty: { gap: 10, paddingVertical: 22 },
  emptyTitle: { fontSize: 16, fontWeight: "600", color: tokens.color.ink },
  skeleton: { height: 10, borderRadius: 8, backgroundColor: tokens.color.track, width: "86%" },
  meal: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12 },
  mealArt: { width: "24%", alignItems: "center" },
  mealName: { fontSize: 16, fontWeight: "700", color: tokens.color.ink },
  mealKcal: { fontSize: 14, fontWeight: "600", color: tokens.color.ink },
  mealMeta: { fontSize: 12, color: tokens.color.secondary },
  water: { flexDirection: "row", alignItems: "center", gap: 12 },
  waterLabel: { fontSize: 15, fontWeight: "600", color: tokens.color.ink },
});
