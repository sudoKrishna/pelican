import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { CustomPlan } from "@pelican/shared";
import type { DailyState } from "../storage";
import { Glyph } from "../components/Glyph";
import { editorial } from "../theme";

export function MealsTab({
  daily,
  plan,
  onScan,
  onPlan,
}: {
  daily: DailyState;
  plan: CustomPlan;
  onScan: () => void;
  onPlan: () => void;
}) {
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.kicker}>Meals</Text>
      <Text style={styles.title}>Your plate, in focus.</Text>
      <Text style={styles.subtitle}>
        Scan a meal, review the estimate, and add it to your day.
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={onScan}
        style={styles.scan}
      >
        <Glyph name="camera" size={34} color="#FFFFFF" />
        <Text style={styles.scanTitle}>Scan your meal</Text>
        <Text style={styles.scanText}>
          Take a photo or choose one from your library
        </Text>
        <View style={styles.scanButton}>
          <Text style={styles.buttonLabel}>Open meal scanner</Text>
          <Glyph name="arrow-up-right" />
        </View>
      </Pressable>
      <View style={styles.stats}>
        <View style={styles.stat}>
          <Text style={styles.value}>{Math.round(daily.calories)}</Text>
          <Text style={styles.subtitle}>of {plan.dailyCalories} kcal</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.value}>{Math.round(daily.protein)}g</Text>
          <Text style={styles.subtitle}>of {plan.proteinGrams}g protein</Text>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={onPlan}
        style={styles.plan}
      >
        <Glyph name="book-open" />
        <Text style={styles.planLabel}>Your meal plan</Text>
        <Glyph name="chevron-right" />
      </Pressable>
      <Text style={styles.section}>Today's meals</Text>
      {daily.meals.length === 0 ? (
        <View style={styles.empty}>
          <Glyph name="coffee" size={28} />
          <Text style={styles.planLabel}>Your first meal starts here</Text>
          <Text style={styles.subtitle}>
            Scan your plate or add a meal from your plan.
          </Text>
        </View>
      ) : (
        [...daily.meals].reverse().map((meal) => (
          <View key={meal.id} style={styles.meal}>
            <Glyph name="check-circle" />
            <View style={{ flex: 1 }}>
              <Text style={styles.planLabel}>{meal.label}</Text>
              <Text style={styles.subtitle}>
                {Math.round(meal.protein)}g protein ·{" "}
                {Math.round(meal.sodiumMg)}mg sodium
              </Text>
            </View>
            <Text style={styles.buttonLabel}>
              {Math.round(meal.calories)} kcal
            </Text>
          </View>
        ))
      )}
      <Text style={styles.note}>
        Photo nutrition values are estimates. Review portions before logging.
      </Text>
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  content: { padding: 20, gap: 16, paddingBottom: 32 },
  kicker: {
    fontSize: 12,
    letterSpacing: 1.3,
    textTransform: "uppercase",
    color: editorial.muted,
  },
  title: {
    fontSize: 32,
    fontWeight: "600",
    letterSpacing: -0.8,
    color: editorial.ink,
  },
  subtitle: { fontSize: 13, lineHeight: 19, color: editorial.subtitle },
  scan: {
    backgroundColor: editorial.ink,
    borderRadius: 24,
    padding: 24,
    gap: 14,
  },
  scanTitle: { fontSize: 26, color: "#FFFFFF", fontWeight: "600" },
  scanText: { color: "#D7D7D7", fontSize: 14, lineHeight: 20 },
  scanButton: {
    backgroundColor: editorial.peach,
    borderRadius: 24,
    padding: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  buttonLabel: { fontSize: 14, fontWeight: "600", color: editorial.ink },
  stats: { flexDirection: "row", gap: 12 },
  stat: {
    flex: 1,
    padding: 18,
    gap: 4,
    backgroundColor: editorial.surface,
    borderRadius: 22,
  },
  value: { fontSize: 28, fontWeight: "600", color: editorial.ink },
  plan: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: editorial.hairline,
    borderRadius: 20,
  },
  planLabel: { flex: 1, fontSize: 15, fontWeight: "600", color: editorial.ink },
  section: { fontSize: 20, fontWeight: "600", color: editorial.ink },
  empty: {
    padding: 24,
    gap: 12,
    alignItems: "center",
    borderRadius: 22,
    backgroundColor: editorial.surface,
  },
  meal: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: editorial.hairline,
  },
  note: { fontSize: 12, lineHeight: 18, color: editorial.muted },
});
