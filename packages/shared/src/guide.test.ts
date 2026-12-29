import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { compareConcerns } from "./concern-trend.js";
import { pickNextUp } from "./next-up.js";

const base = {
  hasRealScan: true,
  daysSinceScan: 1,
  hour: 9,
  mealsLogged: 1,
  waterMl: 1500,
  waterTargetMl: 3000,
  drillDone: true,
  drillTitle: "Chin tucks",
  routineRemaining: 0,
};

describe("next-up picker", () => {
  it("asks for a first scan before anything else", () => {
    assert.equal(pickNextUp({ ...base, hasRealScan: false }).action, "first-scan");
  });

  it("picks the morning drill, then lunch, then water", () => {
    assert.equal(pickNextUp({ ...base, drillDone: false, hour: 8 }).action, "drill");
    assert.equal(
      pickNextUp({ ...base, hour: 13, mealsLogged: 0, drillDone: true }).action,
      "lunch",
    );
    assert.equal(
      pickNextUp({ ...base, hour: 11, waterMl: 200, mealsLogged: 1 }).action,
      "water",
    );
  });

  it("asks for a rescan after a week", () => {
    assert.equal(pickNextUp({ ...base, daysSinceScan: 8 }).action, "rescan");
  });
});

describe("concern trend", () => {
  it("marks a milder concern as better and a missing one as gone", () => {
    const trends = compareConcerns(
      [
        {
          type: "acne",
          severity: "moderate",
          confidence: 0.7,
          region: "chin",
          note: "Several spots.",
        },
        {
          type: "dark_circles",
          severity: "mild",
          confidence: 0.6,
          region: "under_eye_left",
          note: "Mild shadow.",
        },
      ],
      [
        {
          type: "acne",
          severity: "mild",
          confidence: 0.6,
          region: "chin",
          note: "Fewer spots.",
        },
      ],
    );
    assert.equal(trends.find((item) => item.type === "acne")?.change, "better");
    assert.equal(trends.find((item) => item.type === "dark_circles")?.change, "gone");
  });
});
