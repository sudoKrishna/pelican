import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { FoodThumb } from "../components/FoodThumb";
import { LockRow } from "../components/LockRow";
import { useEntitlement } from "../entitlement";
import {
  formatScore,
  waterTargetMl,
  type CustomPlan,
  type FaceScanResult,
  type OnboardingAnswers,
} from "@pelican/shared";
import { Glyph } from "../components/Glyph";
import { hapticLight, hapticSelection } from "../haptics";
import {
  buildDailyChecklist,
  currentStreak,
  debloatStatus,
  greetingFor,
  weekDays,
  type ChecklistItem,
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
  onToggle,
  onAddWater,
  onLogMeal,
  onOpenScan,
  onOpenPlan,
  onOpenPaywall,
  onStartDrill,
}: {
  answers: OnboardingAnswers;
  plan: CustomPlan;
  scan: FaceScanResult;
  daily: DailyState;
  onToggle: (id: string) => void;
  onAddWater: () => void;
  onLogMeal: () => void;
  onOpenScan: () => void;
  onOpenPlan: () => void;
  onOpenPaywall: () => void;
  onStartDrill: (id: DrillId) => void;
}) {
  const entitlement = useEntitlement();
  const checklist = buildDailyChecklist(answers);
  const done = checklist.filter((item) => daily.checklist[item.id]).length;
  const percent = checklist.length === 0 ? 0 : Math.round((done / checklist.length) * 100);
  const today = todayKey();
  const days = weekDays();
  const streak = currentStreak(daily.completedDays, today);
  const waterTarget = waterTargetMl(answers.waterBand);
  const status = debloatStatus({
    waterMl: daily.waterMl,
    waterTarget,
    sodiumMg: daily.sodiumMg,
  });
  const grouped: Record<ChecklistItem["slot"], ChecklistItem[]> = {
    morning: checklist.filter((item) => item.slot === "morning"),
    daytime: checklist.filter((item) => item.slot === "daytime"),
    night: checklist.filter((item) => item.slot === "night"),
  };

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>{greetingFor()}</Text>
          <Text style={styles.brand}>Pelican</Text>
        </View>
        <Image source={pelicanLogo} style={styles.logo} />
      </View>

      <View style={styles.week}>
        {days.map((day) => {
          const isToday = day.date === today;
          const complete = daily.completedDays.includes(day.date);
          return (
            <View
              key={day.date}
              style={[
                styles.day,
                complete ? styles.dayDone : null,
                isToday ? styles.dayToday : null,
              ]}
            >
              <Text
                style={[
                  styles.dayLabel,
                  isToday ? styles.dayLabelOn : null,
                  complete && !isToday ? styles.dayLabelDone : null,
                ]}
              >
                {day.label}
              </Text>
            </View>
          );
        })}
      </View>

      <Pressable style={styles.planCard} onPress={onOpenPlan}>
        <View style={styles.planIcons}>
          <FoodThumb iconKey="dal-rice-bowl" size={48} />
          <FoodThumb iconKey="green-veg-bowl" size={48} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.kicker}>Your plan today</Text>
          <Text style={styles.planTitle}>{plan.explanation ?? plan.headline}</Text>
        </View>
      </Pressable>

      {!entitlement.can("mealPlan") ? (
        <LockRow label="Meal plan is locked" onPress={onOpenPaywall} />
      ) : null}

      <Pressable style={styles.hero} onPress={onOpenScan}>
        <Text style={styles.kicker}>Pelican score</Text>
        <Text style={styles.heroScore}>
          {formatScore(scan.overall)}
          <Text style={styles.potential}> → {formatScore(scan.potential)} Potential</Text>
        </Text>
        <View style={styles.heroMeta}>
          <View style={styles.badge}>
            <Text style={styles.badgeLabel}>{streak} day streak</Text>
          </View>
          <View
            style={[
              styles.badge,
              status.tone === "good" ? styles.badgeGood : styles.badgeWatch,
            ]}
          >
            <Text style={styles.badgeLabel}>{status.label}</Text>
          </View>
        </View>
        <Text style={styles.heroHint}>Tap for the 6-metric face breakdown</Text>
      </Pressable>

      <View style={styles.focus}>
        <Text style={styles.kicker}>#1 Focus</Text>
        <Text style={styles.focusTitle}>{scan.bottleneckTitle}</Text>
        <Text style={styles.focusDetail}>{scan.bottleneckDetail}</Text>
      </View>

      <View style={styles.progressHead}>
        <Text style={styles.section}>Daily protocol</Text>
        <Text style={styles.progressLabel}>
          {done}/{checklist.length}
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${percent}%` }]} />
      </View>

      {(["morning", "daytime", "night"] as const).map((slot) => (
        <View key={slot} style={styles.group}>
          <Text style={styles.slot}>{slot}</Text>
          {grouped[slot].map((item) => {
            const checked = Boolean(daily.checklist[item.id]);
            return (
              <Pressable
                key={item.id}
                style={styles.checkRow}
                onPress={() => {
                  void hapticSelection();
                  onToggle(item.id);
                }}
              >
                <View style={[styles.box, checked ? styles.boxOn : null]}>
                  {checked ? <Glyph name="check" size={13} color="#FFFFFF" /> : null}
                </View>
                <View style={styles.checkCopy}>
                  <Text style={styles.checkTitle}>{item.title}</Text>
                  <Text style={styles.checkDetail}>{item.detail}</Text>
                </View>
                {item.drillId ? (
                  <Pressable
                    onPress={() => {
                      const drillId = item.drillId;
                      if (!drillId) {
                        return;
                      }
                      void hapticLight();
                      onStartDrill(drillId);
                    }}
                    hitSlop={8}
                  >
                    <Glyph name="play" size={16} />
                  </Pressable>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ))}

      <View style={styles.lean}>
        <Text style={styles.kicker}>Leanness & debloat</Text>
        <Meter
          label="Calories"
          value={daily.calories}
          target={plan.dailyCalories}
          unit="kcal"
        />
        <Meter
          label="Protein"
          value={daily.protein}
          target={plan.proteinGrams}
          unit="g"
        />
        <View style={styles.waterRow}>
          <FoodThumb iconKey="water-glass" size={48} />
          <View style={{ flex: 1 }}>
            <Meter label="Water" value={daily.waterMl} target={waterTarget} unit="ml" />
          </View>
        </View>
        {daily.meals.length === 0 ? (
          <View style={styles.emptyMeals}>
            <FoodThumb iconKey="dal-rice-bowl" size={52} />
            <FoodThumb iconKey="green-veg-bowl" size={52} />
            <Text style={styles.emptyCopy}>No meals yet. Snap a plate to log it.</Text>
          </View>
        ) : (
          daily.meals.map((meal) => (
            <Text key={meal.id} style={styles.mealLine}>
              {meal.label} · {meal.calories} kcal
            </Text>
          ))
        )}
        <View style={styles.proteinHint}>
          <FoodThumb iconKey="paneer-tofu" size={44} />
          <FoodThumb iconKey="eggs" size={44} />
          <FoodThumb iconKey="curd-bowl" size={44} />
          <Text style={styles.emptyCopy}>Protein add-ons: paneer, eggs, or curd.</Text>
        </View>
        <View style={styles.quick}>
          <Pressable style={styles.quickBtn} onPress={onAddWater}>
            <Text style={styles.quickLabel}>+250ml Water</Text>
          </Pressable>
          <Pressable style={styles.quickBtnDark} onPress={onLogMeal}>
            <Text style={styles.quickLabelDark}>Snap a meal</Text>
          </Pressable>
        </View>
        <Pressable onPress={onOpenPaywall}>
          <Text style={styles.plansLink}>Plans</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function Meter({
  label,
  value,
  target,
  unit,
}: {
  label: string;
  value: number;
  target: number;
  unit: string;
}) {
  const width = Math.min(100, Math.round((value / Math.max(1, target)) * 100));
  return (
    <View style={styles.meter}>
      <View style={styles.meterMeta}>
        <Text style={styles.meterLabel}>{label}</Text>
        <Text style={styles.meterValue}>
          {Math.round(value)} / {target} {unit}
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fillPeach, { width: `${width}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 28, gap: 14 },
  header: {
    paddingTop: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  greeting: { fontSize: 14, color: editorial.muted, fontWeight: "400" },
  brand: {
    fontSize: 28,
    fontWeight: "500",
    letterSpacing: -0.7,
    color: editorial.ink,
  },
  logo: { width: 40, height: 40, borderRadius: 12 },
  week: {
    flexDirection: "row",
    backgroundColor: editorial.surface,
    borderRadius: 999,
    padding: 6,
    gap: 4,
  },
  day: {
    flex: 1,
    height: 34,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  dayDone: { backgroundColor: editorial.peachFill },
  dayToday: { backgroundColor: editorial.ink },
  dayLabel: { fontSize: 11, color: editorial.muted, fontWeight: "500" },
  dayLabelOn: { color: "#FFFFFF" },
  dayLabelDone: { color: editorial.ink },
  hero: {
    backgroundColor: editorial.surface,
    borderRadius: 20,
    padding: 18,
    gap: 8,
  },
  kicker: {
    fontSize: 11,
    letterSpacing: 1.3,
    fontWeight: "500",
    color: editorial.muted,
    textTransform: "uppercase",
  },
  heroScore: {
    fontSize: 32,
    fontWeight: "500",
    letterSpacing: -0.9,
    color: editorial.ink,
  },
  potential: { color: editorial.peach, fontSize: 18 },
  heroMeta: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  badge: {
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  badgeGood: { backgroundColor: editorial.peachFill },
  badgeWatch: { backgroundColor: "#FFFFFF" },
  badgeLabel: { fontSize: 12, fontWeight: "500", color: editorial.ink },
  heroHint: { fontSize: 13, color: editorial.subtitle },
  focus: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: editorial.hairline,
    padding: 16,
    gap: 6,
  },
  focusTitle: { fontSize: 20, fontWeight: "500", color: editorial.ink, letterSpacing: -0.3 },
  focusDetail: { fontSize: 14, lineHeight: 20, color: editorial.subtitle },
  progressHead: { flexDirection: "row", justifyContent: "space-between" },
  section: { fontSize: 16, fontWeight: "500", color: editorial.ink },
  progressLabel: { fontSize: 13, color: editorial.muted },
  track: {
    height: 6,
    borderRadius: 999,
    backgroundColor: editorial.hairline,
    overflow: "hidden",
  },
  fill: { height: 6, backgroundColor: editorial.ink },
  fillPeach: { height: 6, backgroundColor: editorial.peach },
  group: { gap: 8 },
  slot: {
    fontSize: 12,
    letterSpacing: 1.1,
    textTransform: "uppercase",
    color: editorial.muted,
    fontWeight: "500",
  },
  checkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: editorial.surface,
    borderRadius: 16,
    padding: 12,
  },
  box: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: editorial.hairline,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  boxOn: { backgroundColor: editorial.ink, borderColor: editorial.ink },
  checkCopy: { flex: 1 },
  checkTitle: { fontSize: 15, fontWeight: "500", color: editorial.ink },
  checkDetail: { marginTop: 2, fontSize: 12, lineHeight: 17, color: editorial.subtitle },
  planCard: {
    backgroundColor: editorial.surface,
    borderRadius: 18,
    padding: 14,
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
  },
  planIcons: { flexDirection: "row", gap: 6 },
  planTitle: { fontSize: 14, lineHeight: 20, color: editorial.ink, fontWeight: "500" },
  waterRow: { flexDirection: "row", gap: 10, alignItems: "center" },
  emptyMeals: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  emptyCopy: { flex: 1, fontSize: 13, color: editorial.subtitle },
  mealLine: { fontSize: 13, color: editorial.ink },
  proteinHint: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  plansLink: { textAlign: "center", color: editorial.subtitle, fontSize: 13 },
  lean: {
    backgroundColor: editorial.surface,
    borderRadius: 18,
    padding: 16,
    gap: 12,
  },
  meter: { gap: 6 },
  meterMeta: { flexDirection: "row", justifyContent: "space-between" },
  meterLabel: { fontSize: 13, color: editorial.ink, fontWeight: "500" },
  meterValue: { fontSize: 12, color: editorial.muted },
  quick: { flexDirection: "row", gap: 8 },
  quickBtn: {
    flex: 1,
    height: 42,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  quickBtnDark: {
    flex: 1,
    height: 42,
    borderRadius: 999,
    backgroundColor: editorial.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  quickLabel: { fontSize: 13, fontWeight: "500", color: editorial.ink },
  quickLabelDark: { fontSize: 13, fontWeight: "500", color: "#FFFFFF" },
});
