import {
  computeMealBloatRisk,
  type MealAnalysis,
  type MealItem,
} from "./backend.js";
import type { IndianFood } from "./indian-foods.js";
import { estimatePortionGrams } from "./meal-recognize.js";

export function mealItemFromFood(food: IndianFood): MealItem {
  return {
    name: food.name,
    portion: food.serving,
    grams: estimatePortionGrams({ portion: food.serving, food }),
    calories: food.calories,
    proteinGrams: food.proteinGrams,
    carbGrams: food.carbGrams,
    fatGrams: food.fatGrams,
    sodiumMg: food.sodiumMg,
    foodId: food.id,
    iconKey: food.iconKey,
    oily: food.cooking === "fried" || food.cooking === "oily",
    sweet: food.sweet,
  };
}

export function recalculateMeal(
  analysis: MealAnalysis,
  items: MealItem[],
): MealAnalysis {
  const totals = items.reduce(
    (sum, item) => ({
      calories: sum.calories + item.calories,
      proteinGrams: sum.proteinGrams + item.proteinGrams,
      carbGrams: sum.carbGrams + item.carbGrams,
      fatGrams: sum.fatGrams + item.fatGrams,
      sodiumMg:
        sum.sodiumMg +
        (item.sodiumMg ??
          (analysis.totals.calories > 0
            ? (analysis.totals.sodiumMg * item.calories) /
              analysis.totals.calories
            : 0)),
    }),
    { calories: 0, proteinGrams: 0, carbGrams: 0, fatGrams: 0, sodiumMg: 0 },
  );
  totals.calories = Math.round(totals.calories);
  totals.sodiumMg = Math.round(totals.sodiumMg);
  const risk = computeMealBloatRisk(totals);
  return {
    ...analysis,
    items,
    totals,
    sodiumMg: totals.sodiumMg,
    bloatRisk: risk.risk,
    bloatScore: risk.score,
    bloatTip: risk.tip,
    summary: items.length
      ? `${items.map((item) => item.name).join(", ")}. Estimated nutrition for the listed portions.`
      : "Add the foods on your plate.",
    suggestions: [],
    scoringMode: "deterministic",
  };
}
