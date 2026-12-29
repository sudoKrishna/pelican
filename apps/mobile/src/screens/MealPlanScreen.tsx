import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  NUTRITION_NOTICE,
  buildDietChart,
  buildFallbackMealPlan,
  computeNutritionTargets,
  projectWeight,
  type CustomPlan,
  type Goal,
  type MealPlanMeal,
  type MealPlanRecord,
  type OnboardingAnswers,
} from "@pelican/shared";
import {
  generateMealPlanRemote,
  logMealRemote,
  swapMealRemote,
} from "../api";
import { FoodThumb } from "../components/FoodThumb";
import { LockRow } from "../components/LockRow";
import { useEntitlement } from "../entitlement";
import { hapticLight, hapticSelection } from "../haptics";
import { editorial } from "../theme";

const GOALS: { id: Goal; label: string }[] = [
  { id: "lose", label: "Lose" },
  { id: "maintain", label: "Maintain" },
  { id: "gain", label: "Gain" },
];

function localPlan(
  answers: OnboardingAnswers,
  plan: CustomPlan,
  goal: Goal,
): MealPlanRecord {
  const targets = computeNutritionTargets({
    sex: answers.sex,
    birthDate: answers.birthDate,
    heightCm: answers.heightCm,
    weightKg: answers.weightKg,
    workouts: answers.workouts,
    goal,
    paceKgPerWeek: plan.paceKgPerWeek,
  });
  const built = buildFallbackMealPlan({
    goal,
    diet: answers.diet,
    targets,
  });
  const now = new Date().toISOString();
  return {
    id: "local-plan",
    userId: "local",
    date: now.slice(0, 10),
    goal,
    diet: answers.diet,
    targets,
    meals: built.meals,
    tips: built.tips,
    scoringMode: "deterministic",
    createdAt: now,
    updatedAt: now,
  };
}

export function MealPlanScreen({
  answers,
  plan,
  onClose,
  onLogged,
  onOpenPaywall,
}: {
  answers: OnboardingAnswers;
  plan: CustomPlan;
  onClose: () => void;
  onLogged: (meal: {
    label: string;
    calories: number;
    protein: number;
    sodiumMg: number;
  }) => void;
  onOpenPaywall: () => void;
}) {
  const entitlement = useEntitlement();
  const [goal, setGoal] = useState<Goal>(answers.goal ?? plan.goalKind);
  const [record, setRecord] = useState<MealPlanRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const targets = useMemo(
    () =>
      computeNutritionTargets({
        sex: answers.sex,
        birthDate: answers.birthDate,
        heightCm: answers.heightCm,
        weightKg: answers.weightKg,
        workouts: answers.workouts,
        goal,
        paceKgPerWeek: plan.paceKgPerWeek,
      }),
    [answers, goal, plan.paceKgPerWeek],
  );

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      const remote = entitlement.can("mealPlan")
        ? await generateMealPlanRemote({ goal, diet: answers.diet })
        : null;
      if (!cancelled) {
        setRecord(remote ?? localPlan(answers, plan, goal));
        setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [answers, entitlement, goal, plan]);

  async function swap(meal: MealPlanMeal) {
    if (!entitlement.can("mealPlanSwap")) {
      onOpenPaywall();
      return;
    }
    void hapticLight();
    const remote = await swapMealRemote(meal.slot);
    if (remote) {
      setRecord(remote);
      return;
    }
    setRecord(localPlan(answers, plan, goal));
  }

  async function logMeal(meal: MealPlanMeal) {
    void hapticLight();
    await logMealRemote({
      name: meal.title,
      calories: Math.round(meal.calories),
      proteinGrams: meal.proteinGrams,
      carbGrams: meal.carbGrams,
      fatGrams: meal.fatGrams,
      sodiumMg: 420,
    });
    onLogged({
      label: meal.title,
      calories: Math.round(meal.calories),
      protein: Math.round(meal.proteinGrams),
      sodiumMg: 420,
    });
  }

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Pressable onPress={onClose}>
          <Text style={styles.close}>Close</Text>
        </Pressable>
        <Text style={styles.title}>Your plan today</Text>
      </View>
      <View style={styles.switcher}>
        {GOALS.map((item) => (
          <Pressable
            key={item.id}
            style={[styles.goal, goal === item.id ? styles.goalOn : null]}
            onPress={() => {
              if (item.id !== goal && !entitlement.can("goalSwitch")) {
                onOpenPaywall();
                return;
              }
              void hapticSelection();
              setGoal(item.id);
            }}
          >
            <Text style={[styles.goalLabel, goal === item.id ? styles.goalLabelOn : null]}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.explain}>{targets.explanation}</Text>
      <Text style={styles.explain}>{NUTRITION_NOTICE}</Text>
      <DietWeek
        answers={answers}
        plan={plan}
        goal={goal}
        onLog={(meal) => {
          void logMealRemote({
            name: meal.title,
            calories: meal.calories,
            proteinGrams: meal.proteinGrams,
            carbGrams: meal.carbGrams,
            fatGrams: meal.fatGrams,
            sodiumMg: 420,
          });
          onLogged({
            label: meal.title,
            calories: meal.calories,
            protein: Math.round(meal.proteinGrams),
            sodiumMg: 420,
          });
        }}
      />
      <View style={styles.macros}>
        <MacroRing label="kcal" value={targets.dailyCalories} />
        <MacroRing label="protein" value={targets.proteinGrams} />
        <MacroRing label="carbs" value={targets.carbGrams} />
        <MacroRing label="fat" value={targets.fatGrams} />
      </View>
      {loading ? (
        <ActivityIndicator color={editorial.ink} style={{ marginTop: 24 }} />
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {(record?.meals ?? []).map((meal) => (
            <View key={meal.slot} style={styles.card}>
              <View style={styles.cardHead}>
                <FoodThumb iconKey={meal.iconKey} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.slot}>{meal.slot}</Text>
                  <Text style={styles.mealTitle}>{meal.title}</Text>
                  <Text style={styles.meta}>
                    {Math.round(meal.calories)} kcal · {Math.round(meal.proteinGrams)}g protein
                  </Text>
                </View>
              </View>
              {meal.items.map((item) => (
                <View key={`${meal.slot}-${item.name}`} style={styles.itemRow}>
                  <FoodThumb iconKey={item.iconKey} size={44} />
                  <Text style={styles.itemName}>
                    {item.name} · {Math.round(item.grams)}g
                  </Text>
                </View>
              ))}
              <Text style={styles.note}>{meal.prepNote}</Text>
              <View style={styles.actions}>
                <Pressable style={styles.swap} onPress={() => void swap(meal)}>
                  <Text style={styles.swapLabel}>Swap</Text>
                </Pressable>
                <Pressable style={styles.log} onPress={() => void logMeal(meal)}>
                  <Text style={styles.logLabel}>Log this meal</Text>
                </Pressable>
              </View>
            </View>
          ))}
          {(record?.tips ?? []).map((tip) => (
            <Text key={tip} style={styles.tip}>
              {tip}
            </Text>
          ))}
          {!entitlement.can("mealPlan") ? (
            <LockRow label="Unlock your meal plan" onPress={onOpenPaywall} />
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

function DietWeek({
  answers,
  plan,
  goal,
  onLog,
}: {
  answers: OnboardingAnswers;
  plan: CustomPlan;
  goal: Goal;
  onLog: (meal: { title: string; calories: number; proteinGrams: number; carbGrams: number; fatGrams: number }) => void;
}) {
  const chart = buildDietChart({
    goal,
    diet: answers.diet,
    dailyCalories: plan.dailyCalories,
  });
  const [day, setDay] = useState(0);
  const [weight, setWeight] = useState(String(answers.weightKg ?? ""));
  const [logged, setLogged] = useState<string[]>([]);
  const current = chart[day] ?? chart[0]!;
  const startKg = answers.weightKg ?? 70;
  const projection = projectWeight({
    startKg,
    tdee: plan.tdee,
    dailyCalories: plan.dailyCalories,
    weeks: 12,
  });

  return (
    <View style={{ gap: 10, marginBottom: 12 }}>
      <Text style={styles.mealTitle}>7-day chart</Text>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
        {chart.map((item, index) => (
          <Pressable key={item.label} onPress={() => setDay(index)} style={{ width: 72, padding: 8 }}>
            <Text style={styles.slot}>{item.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {current.meals.map((meal) => (
        <View key={meal.slot} style={styles.card}>
          <FoodThumb iconKey={meal.foods[0]?.iconKey ?? null} />
          <Text style={styles.mealTitle}>{meal.title}</Text>
          <Text style={styles.meta}>
            {meal.calories} kcal · {Math.round(meal.proteinGrams)}g protein
          </Text>
          <Pressable
            style={styles.log}
            onPress={() => {
              onLog(meal);
              setLogged((items) => [...items, `${current.day}-${meal.slot}`]);
            }}
          >
            <Text style={styles.logLabel}>Follow this plan</Text>
          </Pressable>
        </View>
      ))}
      <Text style={styles.meta}>
        Adherence {Math.round((logged.length / Math.max(1, chart.length * 4)) * 100)}% this week
      </Text>
      <Text style={styles.explain}>
        Estimate only: about {projection.expectedKg} kg in 12 weeks if followed, with a realistic adherence band.
      </Text>
      <TextInput
        value={weight}
        onChangeText={setWeight}
        keyboardType="numeric"
        placeholder="Log weight kg"
        placeholderTextColor={editorial.muted}
        style={styles.card}
      />
      {weight ? <Text style={styles.meta}>Logged weight {weight} kg</Text> : null}
    </View>
  );
}

function MacroRing({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.ring}>
      <Text style={styles.ringValue}>{Math.round(value)}</Text>
      <Text style={styles.ringLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: editorial.canvas, paddingHorizontal: 20 },
  head: { paddingTop: 8, gap: 8 },
  close: { color: editorial.subtitle, fontSize: 14 },
  title: { fontSize: 32, fontWeight: "500", letterSpacing: -0.8, color: editorial.ink },
  switcher: {
    marginTop: 12,
    flexDirection: "row",
    backgroundColor: editorial.surface,
    borderRadius: 999,
    padding: 4,
    gap: 4,
  },
  goal: { flex: 1, height: 36, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  goalOn: { backgroundColor: editorial.ink },
  goalLabel: { fontSize: 13, fontWeight: "500", color: editorial.muted },
  goalLabelOn: { color: "#FFFFFF" },
  explain: { marginTop: 12, fontSize: 14, lineHeight: 20, color: editorial.subtitle },
  macros: { flexDirection: "row", gap: 8, marginTop: 12 },
  ring: {
    flex: 1,
    backgroundColor: editorial.surface,
    borderRadius: 16,
    paddingVertical: 10,
    alignItems: "center",
  },
  ringValue: { fontSize: 16, fontWeight: "500", color: editorial.ink },
  ringLabel: { fontSize: 11, color: editorial.muted, textTransform: "uppercase" },
  list: { paddingVertical: 16, gap: 12, paddingBottom: 32 },
  card: { backgroundColor: editorial.surface, borderRadius: 18, padding: 14, gap: 10 },
  cardHead: { flexDirection: "row", gap: 12, alignItems: "center" },
  slot: { fontSize: 11, letterSpacing: 1.1, textTransform: "uppercase", color: editorial.muted },
  mealTitle: { fontSize: 17, fontWeight: "500", color: editorial.ink },
  meta: { fontSize: 12, color: editorial.subtitle },
  itemRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  itemName: { fontSize: 14, color: editorial.ink },
  note: { fontSize: 13, color: editorial.subtitle },
  actions: { flexDirection: "row", gap: 8 },
  swap: {
    flex: 1,
    height: 42,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: editorial.hairline,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  swapLabel: { fontWeight: "500", color: editorial.ink },
  log: {
    flex: 1,
    height: 42,
    borderRadius: 999,
    backgroundColor: editorial.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  logLabel: { fontWeight: "500", color: "#FFFFFF" },
  tip: { fontSize: 13, lineHeight: 18, color: editorial.subtitle },
});
