import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CONCERN_DISCLAIMER,
  CONCERN_TYPES,
  faceConcernSchema,
  normalizeConcerns,
  pillarForConcern,
} from "./concerns.js";
import { REMEDY_LIBRARY, remedyLibraryComplete } from "./remedies.js";

describe("concern schema", () => {
  it("accepts a visible concern and rejects an unknown type", () => {
    const parsed = faceConcernSchema.parse({
      type: "acne",
      severity: "moderate",
      confidence: 0.72,
      region: "left_cheek",
      bbox: { x: 0.2, y: 0.4, w: 0.16, h: 0.12 },
      note: "A few inflamed spots on the left cheek.",
    });
    assert.equal(parsed.region, "left_cheek");
    assert.equal(
      faceConcernSchema.safeParse({
        type: "eczema",
        severity: "mild",
        confidence: 0.4,
        region: "forehead",
        note: "Nope",
      }).success,
      false,
    );
  });

  it("drops invalid or duplicate concerns and keeps visible ones", () => {
    const concerns = normalizeConcerns([
      {
        type: "dark_circles",
        severity: "mild",
        confidence: 0.66,
        region: "under_eye_left",
        note: "Mild shadow under the left eye.",
      },
      {
        type: "dark_circles",
        severity: "mild",
        confidence: 0.5,
        region: "under_eye_left",
        note: "Duplicate.",
      },
      { type: "acne", severity: "mild", confidence: 2, region: "chin", note: "Bad confidence" },
    ]);
    assert.equal(concerns.length, 1);
    assert.equal(concerns[0]?.type, "dark_circles");
  });
});

describe("remedy library", () => {
  it("covers every concern with natural, chemical, habits, routine, timeline, and cautions", () => {
    assert.equal(remedyLibraryComplete(), true);
    assert.equal(Object.keys(REMEDY_LIBRARY).length, CONCERN_TYPES.length);
    for (const type of CONCERN_TYPES) {
      const remedy = REMEDY_LIBRARY[type];
      assert.ok(remedy.natural.length > 0, type);
      assert.ok(remedy.chemical.some((item) => /SPF|acid|niacinamide|minoxidil|ketoconazole|caffeine|ceramide|serum|shampoo|adapalene|peroxide|arbutin|vitamin/i.test(item) || item.length > 0));
      assert.match(remedy.expectedTimeline, /week/i);
      assert.ok(remedy.cautions.length > 0);
    }
    assert.match(CONCERN_DISCLAIMER, /not medical advice/i);
    assert.match(REMEDY_LIBRARY.acne.chemical.join(" "), /Adapalene 0.1%/);
    assert.match(REMEDY_LIBRARY.acne.cautions.join(" "), /dermatologist/i);
    assert.match(REMEDY_LIBRARY.hairline_thinning.chemical.join(" "), /Consult a doctor first/);
  });

  it("maps concerns onto protocol pillars", () => {
    assert.equal(pillarForConcern("acne"), "skin");
    assert.equal(pillarForConcern("dandruff_signs"), "hair_grooming");
    assert.equal(pillarForConcern("dark_circles"), "jaw_neck");
    assert.equal(pillarForConcern("thin_eyebrows"), "jaw_neck");
  });
});
