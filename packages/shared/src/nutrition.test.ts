import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeNutritionTargets,
  dailyCaloriesForPace,
  generateCustomPlan,
  DEFAULT_ONBOARDING_ANSWERS,
} from "./plan.js";
import { buildFallbackMealPlan, validateAndClampMealPlan } from "./meal-plan.js";

describe("nutrition targets", () => {
  it("uses Mifflin-St Jeor, activity, and a capped lose deficit", () => {
    const targets = computeNutritionTargets({
      sex: "female",
      age: 27,
      heightCm: 168,
      weightKg: 62,
      workouts: "3-5",
      goal: "lose",
      paceKgPerWeek: 0.5,
    });
    assert.equal(targets.bmr, 10 * 62 + 6.25 * 168 - 5 * 27 - 161);
    assert.equal(targets.tdee, Math.round(targets.bmr * 1.55));
    assert.ok(targets.dailyCalories <= targets.tdee);
    assert.ok(targets.dailyCalories >= 1200);
    assert.ok(targets.dailyCalories >= Math.round(targets.tdee * 0.75) - 1);
    assert.equal(targets.proteinGrams, Math.round(62 * 2.2));
    assert.equal(targets.fatGrams, Math.round(62 * 0.8));
    assert.match(targets.explanation, /You burn about/);
    assert.match(targets.explanation, /lose 0.5 kg a week/);
  });

  it("never drops men below 1500 kcal and uses TDEE to maintain", () => {
    const lose = dailyCaloriesForPace({
      tdee: 1800,
      goal: "lose",
      paceKgPerWeek: 1,
      sex: "male",
    });
    assert.equal(lose, 1500);

    const maintain = computeNutritionTargets({
      sex: "male",
      age: 30,
      heightCm: 178,
      weightKg: 78,
      workouts: "3-5",
      goal: "maintain",
    });
    assert.equal(maintain.dailyCalories, maintain.tdee);
    assert.equal(maintain.proteinGrams, Math.round(78 * 1.6));
  });

  it("adds 250 to 500 kcal for gain based on pace", () => {
    const slow = dailyCaloriesForPace({
      tdee: 2400,
      goal: "gain",
      paceKgPerWeek: 0.2,
      sex: "male",
    });
    const fast = dailyCaloriesForPace({
      tdee: 2400,
      goal: "gain",
      paceKgPerWeek: 0.8,
      sex: "male",
    });
    assert.equal(slow, 2650);
    assert.equal(fast, 2900);
  });

  it("puts the new targets on the generated custom plan", () => {
    const plan = generateCustomPlan({
      ...DEFAULT_ONBOARDING_ANSWERS,
      sex: "female",
      heightCm: 168,
      weightKg: 62,
      birthDate: "1999-03-15",
      workouts: "3-5",
      goal: "lose",
      paceKgPerWeek: 0.5,
    });
    assert.equal(typeof plan.explanation, "string");
    assert.equal(plan.proteinGrams, Math.round(62 * 2.2));
  });
});

describe("meal plan validation", () => {
  const targets = computeNutritionTargets({
    sex: "female",
    age: 27,
    heightCm: 168,
    weightKg: 62,
    workouts: "3-5",
    goal: "lose",
    paceKgPerWeek: 0.5,
  });

  it("builds a deterministic fallback with required slots and icon keys", () => {
    const plan = buildFallbackMealPlan({
      goal: "lose",
      diet: "vegetarian",
      targets,
    });
    const slots = plan.meals.map((meal) => meal.slot);
    assert.deepEqual(slots, ["breakfast", "lunch", "snack", "dinner"]);
    assert.ok(plan.meals.every((meal) => meal.items.every((item) => item.iconKey)));
    const total = plan.meals.reduce((sum, meal) => sum + meal.calories, 0);
    assert.ok(Math.abs(total - targets.dailyCalories) / targets.dailyCalories <= 0.08);
  });

  it("adds a pre-bed snack for gainers and rejects invalid AI payloads", () => {
    const gainTargets = computeNutritionTargets({
      sex: "male",
      age: 28,
      heightCm: 178,
      weightKg: 74,
      workouts: "6+",
      goal: "gain",
      paceKgPerWeek: 0.25,
    });
    const fallback = buildFallbackMealPlan({
      goal: "gain",
      diet: "balanced",
      targets: gainTargets,
    });
    assert.ok(fallback.meals.some((meal) => meal.slot === "pre-bed"));

    const invalid = validateAndClampMealPlan({
      raw: { meals: [] },
      goal: "lose",
      diet: "vegetarian",
      targets,
    });
    assert.equal(invalid.scoringMode, "deterministic");
    assert.equal(invalid.meals.length, 4);
  });

  it("clamps AI meals toward the calorie target and drops diet violations", () => {
    const result = validateAndClampMealPlan({
      raw: {
        meals: [
          {
            slot: "breakfast",
            title: "Oats",
            items: [{ name: "oats", grams: 60, calories: 900, proteinGrams: 8, carbGrams: 40, fatGrams: 4, iconKey: "oats" }],
          },
          {
            slot: "lunch",
            title: "Chicken plate",
            items: [
              { name: "chicken", grams: 120, calories: 200, proteinGrams: 30, carbGrams: 0, fatGrams: 4, iconKey: "chicken" },
              { name: "rice", grams: 150, calories: 200, proteinGrams: 4, carbGrams: 44, fatGrams: 1, iconKey: "dal-rice-bowl" },
            ],
          },
          {
            slot: "snack",
            title: "Shake",
            items: [{ name: "banana shake", grams: 300, calories: 300, proteinGrams: 10, carbGrams: 40, fatGrams: 8, iconKey: "shake" }],
          },
          {
            slot: "dinner",
            title: "Roti",
            items: [{ name: "roti", grams: 80, calories: 220, proteinGrams: 6, carbGrams: 40, fatGrams: 3, iconKey: "roti" }],
          },
        ],
        tips: ["Keep sodium modest."],
      },
      goal: "lose",
      diet: "vegetarian",
      targets,
    });
    assert.equal(result.scoringMode, "vision");
    assert.ok(result.meals.every((meal) => meal.items.every((item) => !/chicken/i.test(item.name))));
    const total = result.meals.reduce((sum, meal) => sum + meal.calories, 0);
    assert.ok(Math.abs(total - targets.dailyCalories) / targets.dailyCalories <= 0.06);
  });
});
