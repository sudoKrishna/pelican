import assert from "node:assert/strict";
import { it } from "node:test";
import { MEAL_EVAL_FIXTURES } from "./meal-eval-fixtures.js";
import { evaluateFixtures, resolveFixture } from "./meal-eval.js";

it("synthetic meal fixtures recover the labeled Indian dishes", () => {
  assert.equal(MEAL_EVAL_FIXTURES.length >= 5, true);
  const aloo = resolveFixture(MEAL_EVAL_FIXTURES[0]!);
  assert.deepEqual(aloo.predicted, ["aloo-sabzi", "poori", "suji-halwa"]);
  const score = evaluateFixtures();
  assert.equal(score.photos, 5);
  assert.ok(score.recall >= 0.99);
  assert.ok(score.precision >= 0.99);
});
