import assert from "node:assert/strict";
import { it } from "node:test";
import { lookupWorldFood, WORLD_FOODS } from "./world-foods.js";

it("seeds USDA worldwide foods and matches a burger without using rice", () => {
  assert.ok(WORLD_FOODS.length >= 150);
  const burger = lookupWorldFood("burger");
  assert.ok(burger);
  assert.match(burger.name.toLowerCase(), /hamburger|burger/);
  assert.ok(burger.calories > 0);
  assert.ok(burger.fdcId > 0);
  assert.equal(lookupWorldFood("steamed rice"), null);
});
