import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  PLAN_CATALOG,
  TRIAL_CONFIG,
  entitlementsFor,
  hasFeature,
  planById,
  withinLimit,
} from "./billing.js";

describe("plan config", () => {
  it("keeps INR prices, trial, and the Pro highlight in one catalog", () => {
    assert.equal(TRIAL_CONFIG.priceInr, 5);
    assert.equal(TRIAL_CONFIG.days, 3);
    assert.equal(planById("plus").priceInr, 50);
    assert.equal(planById("pro").priceInr, 150);
    assert.equal(planById("premium").priceInr, 500);
    assert.equal(planById("pro").badge, "Most popular");
    assert.equal(PLAN_CATALOG.filter((plan) => plan.highlight).length, 1);
  });
});

describe("entitlement gating", () => {
  it("locks paid features when there is no active plan", () => {
    const none = entitlementsFor(null, "none");
    assert.equal(hasFeature(none, "coach"), false);
    assert.equal(hasFeature(none, "faceScan"), false);
  });

  it("gives Plus limited scans and meals, and Pro unlimited coach access", () => {
    const plus = entitlementsFor("plus", "trial");
    assert.equal(hasFeature(plus, "protocol"), true);
    assert.equal(hasFeature(plus, "coach"), false);
    assert.equal(hasFeature(plus, "mealPlanSwap"), false);
    assert.equal(withinLimit(1, plus.limits.faceScansPerMonth), true);
    assert.equal(withinLimit(2, plus.limits.faceScansPerMonth), false);
    assert.equal(withinLimit(3, plus.limits.snapMealsPerDay), false);

    const pro = entitlementsFor("pro", "active");
    assert.equal(hasFeature(pro, "coach"), true);
    assert.equal(hasFeature(pro, "goalSwitch"), true);
    assert.equal(withinLimit(40, pro.limits.faceScansPerMonth), true);

    const premium = entitlementsFor("premium", "active");
    assert.equal(hasFeature(premium, "weeklyReport"), true);
    assert.equal(hasFeature(premium, "priorityAi"), true);
  });
});
