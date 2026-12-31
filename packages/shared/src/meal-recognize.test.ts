import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  estimatePortionGrams,
  preferredCorrection,
  rankIndianFoodCandidates,
  sanityFoodId,
} from "./meal-recognize.js";

describe("meal recognition rules", () => {
  it("keeps potato curry out of the dal bucket", () => {
    const item = {
      color: "yellow",
      texture: "liquid gravy",
      shape: "potato cubes",
      container: "katori",
      cooking: "oily curry",
      taste: "savory",
      nameHint: "dal",
    };
    const ranked = rankIndianFoodCandidates(item, 30);
    assert.ok(ranked.some((food) => food.id === "aloo-sabzi"));
    assert.equal(sanityFoodId(item, "dal-tadka"), "aloo-sabzi");
  });

  it("maps puffed fried bread to poori and grainy sweet to halwa", () => {
    assert.equal(
      sanityFoodId(
        {
          color: "golden",
          texture: "fried",
          shape: "puffed round bread",
          cooking: "fried",
          taste: "savory",
        },
        "roti",
      ),
      "poori",
    );
    assert.equal(
      sanityFoodId(
        {
          color: "brown",
          texture: "glossy grainy",
          shape: "pudding",
          cooking: "ghee",
          taste: "sweet",
          nameHint: "halwa",
        },
        "curd",
      ),
      "suji-halwa",
    );
  });

  it("estimates katori and roti grams and prefers repeated corrections", () => {
    assert.equal(estimatePortionGrams({ container: "katori", portion: "1 katori" }), 150);
    assert.equal(estimatePortionGrams({ portion: "1 roti" }), 40);
    assert.equal(
      preferredCorrection(
        [{ descriptionKey: "yellow potato cubes katori", toFoodId: "aloo-sabzi", count: 2 }],
        "yellow potato cubes katori",
      ),
      "aloo-sabzi",
    );
    assert.equal(
      preferredCorrection(
        [{ descriptionKey: "yellow potato cubes katori", toFoodId: "aloo-sabzi", count: 1 }],
        "yellow potato cubes katori",
      ),
      null,
    );
  });
});
