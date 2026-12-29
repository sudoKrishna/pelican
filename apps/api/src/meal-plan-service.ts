import {
  buildFallbackMealPlan,
  dietSchema,
  targetsFromProfile,
  validateAndClampMealPlan,
  type Diet,
  type GenerateMealPlanInput,
  type Goal,
  type MealPlanMeal,
  type MealPlanRecord,
  type SwapMealPlanInput,
} from "@pelican/shared";
import { deepseekApiKey, deepseekJson } from "./deepseek.js";
import { getMealPlan, saveMealPlan } from "./billing-store.js";
import { hasPriorityAi } from "./billing-service.js";
import type { StoredUser } from "./looks-data.js";
import { todayIso } from "./runtime.js";

function asDiet(value: string | null | undefined): Diet | null {
  const parsed = dietSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

async function generateMeals(input: {
  user: StoredUser;
  goal: Goal;
  diet: Diet | null;
  variant?: number;
}): Promise<{
  meals: MealPlanMeal[];
  tips: string[];
  scoringMode: "deterministic" | "vision";
  targets: ReturnType<typeof targetsFromProfile>;
}> {
  const targets = targetsFromProfile({
    sex: input.user.sex,
    age: input.user.age,
    birthDate: input.user.birthDate,
    heightCm: input.user.heightCm,
    weightKg: input.user.weightKg,
    workoutFrequency: input.user.workoutFrequency,
    goal: input.goal,
  });
  const fallback = buildFallbackMealPlan({
    goal: input.goal,
    diet: input.diet,
    targets,
    variant: input.variant,
  });

  if (!deepseekApiKey()) {
    return { ...fallback, scoringMode: "deterministic", targets };
  }

  const priority = await hasPriorityAi(input.user);
  const raw = await deepseekJson({
    priority,
    timeoutMs: 25_000,
    temperature: 0.3,
    maxTokens: 1800,
    messages: [
      {
        role: "system",
        content: [
          "You are Pelican's meal planner. Reply with JSON only.",
          '{"meals":[{"slot":"breakfast","title":"Poha plate","prepNote":"...","iconKey":"poha","items":[{"name":"poha","grams":180,"calories":250,"proteinGrams":6,"carbGrams":45,"fatGrams":5,"iconKey":"poha"}]}],"tips":["..."]}',
          "Slots: breakfast, lunch, snack, dinner, and pre-bed only for gain.",
          "Hit the calorie and macro targets within 5 percent.",
          `Goal ${input.goal}. Diet ${input.diet ?? "balanced"}. Calories ${targets.dailyCalories}, protein ${targets.proteinGrams}g, carbs ${targets.carbGrams}g, fat ${targets.fatGrams}g.`,
          "Default to Indian staples: dal, roti, rice, paneer, tofu, curd, eggs, oats, banana, milk, peanut butter, sprouts, poha, rajma. Keep meals low-bloat.",
          "iconKey must match food-<key>.jpg names such as dal-rice-bowl, paneer-tofu, oats, roti, omelette, salad, rajma-rice, shake.",
          input.diet === "vegetarian" ? "No meat or fish." : "",
          input.diet === "vegan" ? "No meat, fish, eggs, or dairy." : "",
        ]
          .filter(Boolean)
          .join(" "),
      },
      {
        role: "user",
        content: "Build today's meal plan as JSON.",
      },
    ],
  });

  const validated = validateAndClampMealPlan({
    raw,
    goal: input.goal,
    diet: input.diet,
    targets,
  });
  return { ...validated, targets };
}

export async function generateUserMealPlan(
  user: StoredUser,
  input: GenerateMealPlanInput,
): Promise<MealPlanRecord> {
  const date = input.date ?? todayIso();
  const goal = input.goal ?? user.goal ?? "lose";
  const diet = input.diet ?? null;
  const generated = await generateMeals({ user, goal, diet });
  return saveMealPlan({
    userId: user.id,
    date,
    goal,
    diet,
    targets: generated.targets,
    meals: generated.meals,
    tips: generated.tips,
    scoringMode: generated.scoringMode,
  });
}

export async function getTodayMealPlan(
  user: StoredUser,
  date = todayIso(),
): Promise<MealPlanRecord> {
  const existing = await getMealPlan(user.id, date);
  if (existing) {
    return existing;
  }
  return generateUserMealPlan(user, { date, goal: user.goal ?? "lose" });
}

export async function swapUserMeal(
  user: StoredUser,
  input: SwapMealPlanInput,
): Promise<MealPlanRecord> {
  const date = input.date ?? todayIso();
  const current = await getTodayMealPlan(user, date);
  const generated = await generateMeals({
    user,
    goal: current.goal,
    diet: asDiet(current.diet),
    variant: 1,
  });
  const replacement =
    generated.meals.find((meal) => meal.slot === input.slot) ??
    current.meals.find((meal) => meal.slot === input.slot);
  if (!replacement) {
    return current;
  }
  const meals = current.meals.map((meal) =>
    meal.slot === input.slot ? replacement : meal,
  );
  return saveMealPlan({
    ...current,
    meals,
    scoringMode: generated.scoringMode,
  });
}
