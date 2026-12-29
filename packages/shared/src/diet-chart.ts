import type { Diet, Goal } from "./plan.js";
import { matchIndianFood, type IndianFood } from "./indian-foods.js";

export type DietChartMeal = {
  slot: "breakfast" | "lunch" | "snack" | "dinner";
  title: string;
  foods: IndianFood[];
  calories: number;
  proteinGrams: number;
  carbGrams: number;
  fatGrams: number;
};

export type DietChartDay = {
  day: number;
  label: string;
  meals: DietChartMeal[];
  calories: number;
};

const LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function food(name: string): IndianFood {
  const match = matchIndianFood(name);
  if (!match) {
    throw new Error(`Missing food ${name}`);
  }
  return match;
}

function meal(slot: DietChartMeal["slot"], title: string, names: string[]): DietChartMeal {
  const foods = names.map(food);
  return {
    slot,
    title,
    foods,
    calories: foods.reduce((sum, item) => sum + item.calories, 0),
    proteinGrams: foods.reduce((sum, item) => sum + item.proteinGrams, 0),
    carbGrams: foods.reduce((sum, item) => sum + item.carbGrams, 0),
    fatGrams: foods.reduce((sum, item) => sum + item.fatGrams, 0),
  };
}

export function buildDietChart(input: {
  goal: Goal;
  diet: Diet | null;
  dailyCalories: number;
}): DietChartDay[] {
  const veg = input.diet === "vegetarian" || input.diet === "vegan";
  const vegan = input.diet === "vegan";
  const lunchProtein = vegan ? "Chole" : veg ? "Dal tadka" : "Chicken curry";
  const dinnerProtein = vegan ? "Rajma" : veg ? "Palak paneer" : "Fish curry";
  const snack = input.goal === "gain" ? "Banana" : "Sprouts chaat";
  const scale = input.dailyCalories / 2000;

  return LABELS.map((label, index) => {
    const meals = [
      meal("breakfast", "Breakfast", index % 2 === 0 ? ["Poha", "Curd"] : ["Idli", "Sambar"]),
      meal("lunch", "Lunch", ["Roti", lunchProtein, "Salad"]),
      meal("snack", "Snack", [snack]),
      meal("dinner", "Dinner", ["Roti", dinnerProtein, vegan ? "Salad" : "Raita"]),
    ].map((item) => ({
      ...item,
      calories: Math.round(item.calories * Math.max(0.75, Math.min(1.25, scale))),
    }));
    return {
      day: index + 1,
      label,
      meals,
      calories: meals.reduce((sum, item) => sum + item.calories, 0),
    };
  });
}

export function projectWeight(input: {
  startKg: number;
  tdee: number;
  dailyCalories: number;
  weeks: number;
  adherence?: number;
}): { expectedKg: number; lowKg: number; highKg: number } {
  const adherence = input.adherence ?? 0.8;
  const dailyGap = input.tdee - input.dailyCalories;
  const kg = (dailyGap * 7 * input.weeks * adherence) / 7700;
  const expectedKg = Math.round((input.startKg - kg) * 10) / 10;
  const band = Math.abs(kg) * 0.25;
  return {
    expectedKg,
    lowKg: Math.round((expectedKg - band) * 10) / 10,
    highKg: Math.round((expectedKg + band) * 10) / 10,
  };
}

export function adherencePercent(planned: number, logged: number): number {
  if (planned <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((logged / planned) * 100)));
}
