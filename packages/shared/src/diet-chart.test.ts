import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildDietChart, projectWeight } from "./diet-chart.js";
import { INDIAN_FOODS, matchIndianFood } from "./indian-foods.js";

describe("indian food matching", () => {
  it("keeps about 200 dishes and matches the test plate", () => {
    assert.ok(INDIAN_FOODS.length >= 200);
    assert.equal(matchIndianFood("aloo curry")?.name, "Aloo sabzi");
    assert.equal(matchIndianFood("puri")?.name, "Poori");
    assert.equal(matchIndianFood("sooji halwa")?.name, "Suji halwa");
    assert.equal(matchIndianFood("dal")?.cooking, "oily");
  });
});

describe("diet chart and projection", () => {
  it("builds 7 vegetarian days without chicken", () => {
    const chart = buildDietChart({ goal: "lose", diet: "vegetarian", dailyCalories: 1800 });
    assert.equal(chart.length, 7);
    const names = chart.flatMap((day) => day.meals.flatMap((meal) => meal.foods.map((food) => food.name)));
    assert.equal(names.some((name) => /chicken|fish|egg/i.test(name)), false);
  });

  it("projects weight from energy balance", () => {
    const projection = projectWeight({
      startKg: 70,
      tdee: 2400,
      dailyCalories: 1900,
      weeks: 4,
      adherence: 1,
    });
    assert.equal(projection.expectedKg, 68.2);
  });
});
