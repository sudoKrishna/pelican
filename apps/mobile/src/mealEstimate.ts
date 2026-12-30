import {
  computeMealBloatRisk,
  type Diet,
  type MealAnalysis,
} from "@pelican/shared";

// A bundled demo is the only photo with known local contents. Never infer food
// from a file URI, a diet preference, or a failed network request.
export function estimateMealLocal(input: {
  photoUri?: string | null;
  diet?: Diet | null;
}): MealAnalysis | null {
  if (input.photoUri !== "sample-plate") return null;
  const items = [
    {
      name: "Dal",
      portion: "1 katori",
      calories: 180,
      proteinGrams: 9,
      carbGrams: 22,
      fatGrams: 5,
    },
    {
      name: "Rice",
      portion: "1 cup",
      calories: 210,
      proteinGrams: 4,
      carbGrams: 45,
      fatGrams: 1,
    },
  ];
  const totals = {
    calories: 390,
    proteinGrams: 13,
    carbGrams: 67,
    fatGrams: 6,
    sodiumMg: 420,
  };
  const risk = computeMealBloatRisk(totals);
  return {
    items,
    totals,
    sodiumMg: totals.sodiumMg,
    bloatRisk: risk.risk,
    bloatScore: risk.score,
    bloatTip: risk.tip,
    summary:
      "Demo only: dal and rice. These are sample values, not a photo analysis.",
    suggestions: [],
    scoringMode: "deterministic",
  };
}
