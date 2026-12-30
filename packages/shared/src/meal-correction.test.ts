import assert from "node:assert/strict";
import { it } from "node:test";
import { mealItemFromFood, recalculateMeal } from "./meal-correction.js";
import { matchIndianFood } from "./indian-foods.js";
import type { MealAnalysis } from "./backend.js";

const original: MealAnalysis = {
  items: [],
  totals: {
    calories: 999,
    proteinGrams: 90,
    carbGrams: 90,
    fatGrams: 90,
    sodiumMg: 999,
  },
  sodiumMg: 999,
  bloatRisk: "high",
  bloatScore: 90,
  bloatTip: "Old tip",
  summary: "Paneer, roti and curd",
  suggestions: [{ text: "Old suggestion", iconKey: null }],
  scoringMode: "vision",
};
it("replacing the plate updates all nutrition, food names and sweet/fried flags", () => {
  const foods = ["aloo sabzi", "rice", "puri", "suji halwa"].map((name) => {
    const food = matchIndianFood(name);
    assert.ok(food);
    return food;
  });
  const corrected = recalculateMeal(original, foods.map(mealItemFromFood));
  for (const key of [
    "calories",
    "proteinGrams",
    "carbGrams",
    "fatGrams",
    "sodiumMg",
  ] as const) {
    assert.equal(
      corrected.totals[key],
      foods.reduce((sum, food) => sum + food[key], 0),
    );
  }
  assert.doesNotMatch(corrected.summary, /paneer|roti|curd/i);
  assert.match(corrected.summary, /aloo sabzi.*rice.*poori.*suji halwa/i);
  assert.equal(corrected.items[2]?.oily, true);
  assert.equal(corrected.items[3]?.sweet, true);
  assert.deepEqual(corrected.suggestions, []);
  assert.equal(corrected.scoringMode, "deterministic");
});
it("removing all foods clears nutrition and the old summary", () => {
  const empty = recalculateMeal(original, []);
  assert.equal(empty.totals.calories, 0);
  assert.equal(empty.totals.sodiumMg, 0);
  assert.equal(empty.items.length, 0);
  assert.doesNotMatch(empty.summary, /paneer/i);
});

it("plain rice is never matched to rice pudding, and unknown names stay unknown", () => {
  assert.equal(matchIndianFood("rice")?.id, "steamed-rice");
  assert.equal(matchIndianFood("puri")?.id, "poori");
  assert.equal(matchIndianFood("unidentified curry"), null);
  assert.equal(matchIndianFood("aalo saji")?.id, "aloo-sabzi");
});
