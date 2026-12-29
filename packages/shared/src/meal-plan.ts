import { z } from "zod";
import { foodIconKeySchema, type FoodIconKey } from "./backend.js";
import {
  computeNutritionTargets,
  type NutritionTargets,
} from "./plan.js";
import {
  dietSchema,
  goalSchema,
  type Diet,
  type Goal,
  type OnboardingAnswers,
  type Sex,
  type WorkoutBand,
} from "./plan.js";

export const mealPlanSlotSchema = z.enum([
  "breakfast",
  "lunch",
  "snack",
  "dinner",
  "pre-bed",
]);
export type MealPlanSlot = z.infer<typeof mealPlanSlotSchema>;

export const mealPlanItemSchema = z.object({
  name: z.string().min(1),
  grams: z.number().nonnegative(),
  calories: z.number().nonnegative(),
  proteinGrams: z.number().nonnegative(),
  carbGrams: z.number().nonnegative(),
  fatGrams: z.number().nonnegative(),
  iconKey: foodIconKeySchema.nullable(),
});
export type MealPlanItem = z.infer<typeof mealPlanItemSchema>;

export const mealPlanMealSchema = z.object({
  slot: mealPlanSlotSchema,
  title: z.string().min(1),
  items: z.array(mealPlanItemSchema).min(1),
  calories: z.number().nonnegative(),
  proteinGrams: z.number().nonnegative(),
  carbGrams: z.number().nonnegative(),
  fatGrams: z.number().nonnegative(),
  prepNote: z.string(),
  iconKey: foodIconKeySchema.nullable(),
});
export type MealPlanMeal = z.infer<typeof mealPlanMealSchema>;

export const mealPlanTargetsSchema = z.object({
  bmr: z.number(),
  tdee: z.number(),
  dailyCalories: z.number(),
  proteinGrams: z.number(),
  carbGrams: z.number(),
  fatGrams: z.number(),
  proteinPerKg: z.number(),
  fatPerKg: z.number(),
  paceKgPerWeek: z.number(),
  goal: goalSchema,
  explanation: z.string(),
});

export const mealPlanSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  date: z.string(),
  goal: goalSchema,
  diet: dietSchema.nullable(),
  targets: mealPlanTargetsSchema,
  meals: z.array(mealPlanMealSchema).min(1),
  tips: z.array(z.string().min(1)),
  scoringMode: z.enum(["deterministic", "vision"]),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type MealPlanRecord = z.infer<typeof mealPlanSchema>;

export const generateMealPlanSchema = z.object({
  goal: goalSchema.optional(),
  diet: dietSchema.optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});
export type GenerateMealPlanInput = z.infer<typeof generateMealPlanSchema>;

export const swapMealPlanSchema = z.object({
  slot: mealPlanSlotSchema,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});
export type SwapMealPlanInput = z.infer<typeof swapMealPlanSchema>;

const aiMealPlanSchema = z.object({
  meals: z.array(
    z.object({
      slot: z.string(),
      title: z.string().optional(),
      prepNote: z.string().optional(),
      iconKey: z.string().nullable().optional(),
      items: z.array(
        z.object({
          name: z.string(),
          grams: z.number().optional(),
          calories: z.number().optional(),
          proteinGrams: z.number().optional(),
          protein: z.number().optional(),
          carbGrams: z.number().optional(),
          carbs: z.number().optional(),
          fatGrams: z.number().optional(),
          fat: z.number().optional(),
          iconKey: z.string().nullable().optional(),
        }),
      ),
    }),
  ),
  tips: z.array(z.string()).optional(),
});

export function goalTips(goal: Goal): string[] {
  if (goal === "gain") {
    return [
      "Add a banana-peanut-butter shake if you are short on calories.",
      "Whole milk, nuts, and curd are easy calorie-dense add-ons.",
    ];
  }
  if (goal === "lose") {
    return [
      "Fill half the plate with greens, cucumber, or sprouts.",
      "Egg whites, dal, and curd keep protein high without extra bloat.",
    ];
  }
  return [
    "Keep a balanced plate: protein, a fist of carbs, and vegetables.",
    "Stay close to the calorie target without skipping meals.",
  ];
}

function asIconKey(value: string | null | undefined): FoodIconKey | null {
  const parsed = foodIconKeySchema.safeParse(value);
  return parsed.success ? parsed.data : inferPlanIconKey(value ?? "");
}

export function inferPlanIconKey(text: string): FoodIconKey | null {
  const value = text.toLowerCase();
  if (/\b(paneer|tofu)\b/.test(value)) return "paneer-tofu";
  if (/\b(milk|doodh)\b/.test(value)) return "milk-bottle";
  if (/\b(curd|yogurt|yoghurt|dahi)\b/.test(value)) return "curd-bowl";
  if (/\bbanana\b/.test(value)) return "banana";
  if (/\beggs?\b/.test(value)) return "eggs";
  if (/\b(rajma)\b/.test(value)) return "rajma-rice";
  if (/\b(omelette|egg white)\b/.test(value)) return "omelette";
  if (/\b(dal|daal|rice|khichdi)\b/.test(value)) return "dal-rice-bowl";
  if (/\b(water)\b/.test(value)) return "water-glass";
  if (/\b(oats|oatmeal)\b/.test(value)) return "oats";
  if (/\b(roti|chapati|phulka)\b/.test(value)) return "roti";
  if (/\bchicken\b/.test(value)) return "chicken";
  if (/\bpeanut\b/.test(value)) return "peanut-butter";
  if (/\b(nuts|almond|walnut)\b/.test(value)) return "nuts";
  if (/\bsprouts?\b/.test(value)) return "sprouts";
  if (/\b(shake|smoothie)\b/.test(value)) return "shake";
  if (/\bpoha\b/.test(value)) return "poha";
  if (/\b(fruit)\b/.test(value)) return "fruit-bowl";
  if (/\b(salad|chickpea|chana)\b/.test(value)) return "salad";
  if (/\b(greens|sabzi|vegetable|spinach|cucumber)\b/.test(value)) {
    return "green-veg-bowl";
  }
  return foodIconKeySchema.safeParse(value).success
    ? (value as FoodIconKey)
    : null;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function mealTotals(items: MealPlanItem[]) {
  return items.reduce(
    (acc, item) => ({
      calories: acc.calories + item.calories,
      proteinGrams: acc.proteinGrams + item.proteinGrams,
      carbGrams: acc.carbGrams + item.carbGrams,
      fatGrams: acc.fatGrams + item.fatGrams,
    }),
    { calories: 0, proteinGrams: 0, carbGrams: 0, fatGrams: 0 },
  );
}

function item(
  name: string,
  grams: number,
  calories: number,
  proteinGrams: number,
  carbGrams: number,
  fatGrams: number,
  iconKey: FoodIconKey | null,
): MealPlanItem {
  return { name, grams, calories, proteinGrams, carbGrams, fatGrams, iconKey };
}

function meal(
  slot: MealPlanSlot,
  title: string,
  items: MealPlanItem[],
  prepNote: string,
  iconKey: FoodIconKey | null,
): MealPlanMeal {
  const totals = mealTotals(items);
  return {
    slot,
    title,
    items,
    calories: Math.round(totals.calories),
    proteinGrams: round1(totals.proteinGrams),
    carbGrams: round1(totals.carbGrams),
    fatGrams: round1(totals.fatGrams),
    prepNote,
    iconKey,
  };
}

function scaleMeal(source: MealPlanMeal, factor: number): MealPlanMeal {
  const items = source.items.map((entry) => ({
    ...entry,
    grams: Math.max(1, Math.round(entry.grams * factor)),
    calories: round1(entry.calories * factor),
    proteinGrams: round1(entry.proteinGrams * factor),
    carbGrams: round1(entry.carbGrams * factor),
    fatGrams: round1(entry.fatGrams * factor),
  }));
  return meal(source.slot, source.title, items, source.prepNote, source.iconKey);
}

function dietAllowsEggs(diet: Diet | null): boolean {
  return diet !== "vegan";
}

function dietAllowsDairy(diet: Diet | null): boolean {
  return diet !== "vegan";
}

function dietAllowsChicken(diet: Diet | null): boolean {
  return (
    diet !== "vegetarian" &&
    diet !== "vegan" &&
    diet !== "pescatarian"
  );
}

function proteinItem(diet: Diet | null, grams: number): MealPlanItem {
  if (diet === "vegan") {
    return item("tofu", grams, grams * 1.2, grams * 0.12, grams * 0.03, grams * 0.07, "paneer-tofu");
  }
  if (dietAllowsChicken(diet) && diet !== "vegetarian") {
    return item("chicken breast", grams, grams * 1.65, grams * 0.31, 0, grams * 0.036, "chicken");
  }
  return item("paneer", grams, grams * 2.65, grams * 0.18, grams * 0.04, grams * 0.2, "paneer-tofu");
}

export function buildFallbackMealPlan(input: {
  goal: Goal;
  diet: Diet | null;
  targets: NutritionTargets;
  variant?: number;
}): { meals: MealPlanMeal[]; tips: string[] } {
  const variant = input.variant ?? 0;
  const dairy = dietAllowsDairy(input.diet);
  const eggs = dietAllowsEggs(input.diet);
  const breakfastProtein = eggs
    ? input.goal === "lose"
      ? item("egg white omelette", 140, 120, 18, 2, 4, "omelette")
      : item("eggs", 100, 155, 13, 1, 11, "eggs")
    : item("sprouts", 80, 80, 7, 12, 1, "sprouts");
  const breakfastCarb =
    variant % 2 === 0
      ? item("poha", 180, 250, 6, 45, 5, "poha")
      : item("oats", 60, 230, 8, 40, 4, "oats");
  const lunchProtein = proteinItem(input.diet, input.goal === "gain" ? 140 : 110);
  const dinnerProtein = proteinItem(input.diet, input.goal === "lose" ? 100 : 120);

  const meals: MealPlanMeal[] = [
    meal(
      "breakfast",
      variant % 2 === 0 ? "Poha plate" : "Oats bowl",
      [
        breakfastCarb,
        breakfastProtein,
        dairy
          ? item("milk", 200, 120, 6, 10, 6, "milk-bottle")
          : item("banana", 100, 89, 1, 23, 0, "banana"),
      ],
      "Keep the tadka light and skip extra oil.",
      breakfastCarb.iconKey,
    ),
    meal(
      "lunch",
      variant % 2 === 0 ? "Dal rice bowl" : "Rajma rice bowl",
      [
        variant % 2 === 0
          ? item("dal", 180, 180, 12, 24, 4, "dal-rice-bowl")
          : item("rajma", 180, 210, 13, 32, 3, "rajma-rice"),
        item(
          "rice",
          input.goal === "lose" ? 120 : 180,
          input.goal === "lose" ? 156 : 234,
          3,
          34,
          0,
          variant % 2 === 0 ? "dal-rice-bowl" : "rajma-rice",
        ),
        lunchProtein,
        item("greens", 80, 25, 2, 4, 0, "green-veg-bowl"),
      ],
      "Salt lightly. Add cucumber on the side for volume.",
      variant % 2 === 0 ? "dal-rice-bowl" : "rajma-rice",
    ),
    meal(
      "snack",
      input.goal === "gain" ? "Banana shake" : "Curd fruit snack",
      input.goal === "gain"
        ? [
            item("banana", 120, 107, 1, 27, 0, "banana"),
            item("peanut butter", 20, 120, 5, 4, 10, "peanut-butter"),
            dairy
              ? item("milk", 250, 150, 8, 12, 8, "milk-bottle")
              : item("oats", 30, 115, 4, 20, 2, "oats"),
          ]
        : input.goal === "lose"
          ? [
              item("chickpea salad", 160, 180, 10, 24, 5, "salad"),
              item("sprouts", 80, 80, 7, 12, 1, "sprouts"),
            ]
          : [
              dairy
                ? item("curd", 150, 90, 8, 7, 4, "curd-bowl")
                : item("sprouts", 100, 100, 9, 15, 1, "sprouts"),
              item("fruit", 120, 70, 1, 17, 0, "fruit-bowl"),
            ],
      input.goal === "gain"
        ? "Blend and drink between meals."
        : "A light snack that keeps sodium modest.",
      input.goal === "gain" ? "shake" : input.goal === "lose" ? "salad" : "curd-bowl",
    ),
    meal(
      "dinner",
      "Roti sabzi plate",
      [
        item("roti", input.goal === "lose" ? 60 : 90, input.goal === "lose" ? 180 : 270, 6, 36, 2, "roti"),
        dinnerProtein,
        item("sabzi", 150, 90, 4, 12, 3, "green-veg-bowl"),
      ],
      "Finish dinner with a glass of water, not a salty pickle.",
      "roti",
    ),
  ];

  if (input.goal === "gain") {
    meals.push(
      meal(
        "pre-bed",
        "Night casein plate",
        [
          dairy
            ? item("curd", 200, 120, 10, 9, 5, "curd-bowl")
            : item("tofu", 80, 96, 10, 2, 6, "paneer-tofu"),
          item("nuts", 20, 120, 4, 4, 10, "nuts"),
        ],
        "A small calorie-dense snack before bed.",
        "nuts",
      ),
    );
  }

  const current = meals.reduce((sum, entry) => sum + entry.calories, 0);
  const factor =
    current > 0 ? Math.max(0.7, Math.min(1.4, input.targets.dailyCalories / current)) : 1;
  return {
    meals: meals.map((entry) => scaleMeal(entry, factor)),
    tips: goalTips(input.goal),
  };
}

export function validateAndClampMealPlan(input: {
  raw: unknown;
  goal: Goal;
  diet: Diet | null;
  targets: NutritionTargets;
}): { meals: MealPlanMeal[]; tips: string[]; scoringMode: "deterministic" | "vision" } {
  const parsed = aiMealPlanSchema.safeParse(input.raw);
  if (!parsed.success) {
    return { ...buildFallbackMealPlan(input), scoringMode: "deterministic" };
  }

  const meals: MealPlanMeal[] = [];
  for (const rawMeal of parsed.data.meals) {
    const slot = mealPlanSlotSchema.safeParse(rawMeal.slot);
    if (!slot.success) {
      continue;
    }
    if (slot.data === "pre-bed" && input.goal !== "gain") {
      continue;
    }
    const items = rawMeal.items
      .map((rawItem) => {
        const name = rawItem.name.trim();
        if (!name) {
          return null;
        }
        if (
          (input.diet === "vegan" && /\b(paneer|milk|curd|egg|chicken|yogurt)\b/i.test(name)) ||
          (input.diet === "vegetarian" && /\b(chicken|fish|mutton|meat)\b/i.test(name))
        ) {
          return null;
        }
        const parsedItem = mealPlanItemSchema.safeParse({
          name,
          grams: Math.max(0, rawItem.grams ?? 0),
          calories: Math.max(0, rawItem.calories ?? 0),
          proteinGrams: Math.max(0, rawItem.proteinGrams ?? rawItem.protein ?? 0),
          carbGrams: Math.max(0, rawItem.carbGrams ?? rawItem.carbs ?? 0),
          fatGrams: Math.max(0, rawItem.fatGrams ?? rawItem.fat ?? 0),
          iconKey: asIconKey(rawItem.iconKey) ?? inferPlanIconKey(name),
        });
        return parsedItem.success ? parsedItem.data : null;
      })
      .filter((entry): entry is MealPlanItem => entry !== null);
    if (items.length === 0) {
      continue;
    }
    meals.push(
      meal(
        slot.data,
        rawMeal.title?.trim() || slot.data,
        items,
        rawMeal.prepNote?.trim() || "Keep the prep simple and lightly salted.",
        asIconKey(rawMeal.iconKey) ?? items[0]?.iconKey ?? null,
      ),
    );
  }

  const required: MealPlanSlot[] = ["breakfast", "lunch", "snack", "dinner"];
  if (required.some((slot) => !meals.some((entry) => entry.slot === slot))) {
    return { ...buildFallbackMealPlan(input), scoringMode: "deterministic" };
  }

  const total = meals.reduce((sum, entry) => sum + entry.calories, 0);
  const delta = Math.abs(total - input.targets.dailyCalories) / Math.max(1, input.targets.dailyCalories);
  const normalized =
    delta > 0.05
      ? meals.map((entry) =>
          scaleMeal(entry, input.targets.dailyCalories / Math.max(1, total)),
        )
      : meals;

  const tips = (parsed.data.tips ?? []).map((tip) => tip.trim()).filter(Boolean);
  return {
    meals: normalized,
    tips: tips.length > 0 ? tips.slice(0, 4) : goalTips(input.goal),
    scoringMode: "vision",
  };
}

export function targetsFromAnswers(
  answers: Pick<
    OnboardingAnswers,
    "sex" | "birthDate" | "heightCm" | "weightKg" | "workouts" | "goal" | "paceKgPerWeek"
  >,
  goal?: Goal,
): NutritionTargets {
  return computeNutritionTargets({
    sex: answers.sex,
    birthDate: answers.birthDate,
    heightCm: answers.heightCm,
    weightKg: answers.weightKg,
    workouts: answers.workouts,
    goal: goal ?? answers.goal,
    paceKgPerWeek: answers.paceKgPerWeek,
  });
}

export function targetsFromProfile(input: {
  sex: Sex | null;
  age: number | null;
  birthDate: string | null;
  heightCm: number | null;
  weightKg: number | null;
  workoutFrequency: WorkoutBand | null;
  goal: Goal | null;
}): NutritionTargets {
  return computeNutritionTargets({
    sex: input.sex,
    age: input.age,
    birthDate: input.birthDate,
    heightCm: input.heightCm ?? 170,
    weightKg: input.weightKg ?? 70,
    workouts: input.workoutFrequency,
    goal: input.goal,
  });
}
