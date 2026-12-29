import {
  computeMealBloatRisk,
  mealAnalysisSchema,
  type Diet,
  type MealAnalysis,
  type MealItem,
} from "@pelican/shared";

type Plate = {
  summary: string;
  items: MealItem[];
};

const PLATES: Plate[] = [
  {
    summary: "Dal, rice, and a side of greens",
    items: [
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
      {
        name: "Greens",
        portion: "1 bowl",
        calories: 70,
        proteinGrams: 3,
        carbGrams: 10,
        fatGrams: 2,
      },
    ],
  },
  {
    summary: "Paneer, roti, and curd",
    items: [
      {
        name: "Paneer",
        portion: "100 g",
        calories: 265,
        proteinGrams: 18,
        carbGrams: 6,
        fatGrams: 20,
      },
      {
        name: "Roti",
        portion: "2 pieces",
        calories: 180,
        proteinGrams: 6,
        carbGrams: 36,
        fatGrams: 3,
      },
      {
        name: "Curd",
        portion: "1 bowl",
        calories: 98,
        proteinGrams: 6,
        carbGrams: 8,
        fatGrams: 4,
      },
    ],
  },
  {
    summary: "Eggs, toast, and fruit",
    items: [
      {
        name: "Eggs",
        portion: "2 eggs",
        calories: 156,
        proteinGrams: 12,
        carbGrams: 1,
        fatGrams: 11,
      },
      {
        name: "Toast",
        portion: "2 slices",
        calories: 160,
        proteinGrams: 6,
        carbGrams: 28,
        fatGrams: 2,
      },
      {
        name: "Banana",
        portion: "1 fruit",
        calories: 105,
        proteinGrams: 1,
        carbGrams: 27,
        fatGrams: 0,
      },
    ],
  },
  {
    summary: "Chicken rice bowl with salad",
    items: [
      {
        name: "Chicken",
        portion: "120 g",
        calories: 198,
        proteinGrams: 32,
        carbGrams: 0,
        fatGrams: 7,
      },
      {
        name: "Rice",
        portion: "1 cup",
        calories: 210,
        proteinGrams: 4,
        carbGrams: 45,
        fatGrams: 1,
      },
      {
        name: "Salad",
        portion: "1 bowl",
        calories: 80,
        proteinGrams: 3,
        carbGrams: 12,
        fatGrams: 3,
      },
    ],
  },
];

function hashUnit(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967295;
}

function plateForDiet(diet: Diet | null | undefined, seed: number): Plate {
  const fallback = PLATES[0];
  if (!fallback) {
    throw new Error("Meal estimate plates are missing.");
  }
  if (diet === "vegan") {
    return fallback;
  }
  if (diet === "vegetarian" || diet === "flexitarian") {
    return seed > 0.5 ? (PLATES[1] ?? fallback) : fallback;
  }
  if (diet === "low-carb" || diet === "keto") {
    return {
      summary: "Eggs, paneer, and greens",
      items: [
        {
          name: "Eggs",
          portion: "2 eggs",
          calories: 156,
          proteinGrams: 12,
          carbGrams: 1,
          fatGrams: 11,
        },
        {
          name: "Paneer",
          portion: "80 g",
          calories: 212,
          proteinGrams: 14,
          carbGrams: 5,
          fatGrams: 16,
        },
        {
          name: "Greens",
          portion: "1 bowl",
          calories: 70,
          proteinGrams: 3,
          carbGrams: 10,
          fatGrams: 2,
        },
      ],
    };
  }
  const index = Math.floor(seed * PLATES.length) % PLATES.length;
  return PLATES[index] ?? fallback;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function estimateMealLocal(input: {
  photoUri?: string | null;
  diet?: Diet | null;
}): MealAnalysis {
  const seed = hashUnit(input.photoUri ?? "sample-plate");
  const plate =
    input.photoUri === "sample-plate"
      ? plateForDiet(input.diet === "vegan" ? "vegan" : "vegetarian", 0.1)
      : plateForDiet(input.diet, seed);
  const sodiumMg = Math.round(420 + seed * 380);
  const calories = Math.round(
    plate.items.reduce((sum, item) => sum + item.calories, 0),
  );
  const proteinGrams = round1(
    plate.items.reduce((sum, item) => sum + item.proteinGrams, 0),
  );
  const carbGrams = round1(
    plate.items.reduce((sum, item) => sum + item.carbGrams, 0),
  );
  const fatGrams = round1(
    plate.items.reduce((sum, item) => sum + item.fatGrams, 0),
  );
  const risk = computeMealBloatRisk({ sodiumMg, calories });
  const vegan = input.diet === "vegan";

  return mealAnalysisSchema.parse({
    items: plate.items,
    totals: { calories, proteinGrams, carbGrams, fatGrams, sodiumMg },
    sodiumMg,
    bloatRisk: risk.risk,
    bloatScore: risk.score,
    bloatTip: risk.tip,
    summary: `${plate.summary}: about ${calories} kcal and ${proteinGrams} g protein.`,
    suggestions: vegan
      ? [
          { text: "Add tofu or a scoop of dal for protein.", iconKey: "paneer-tofu" },
          { text: "Add a side of greens to keep the plate filling.", iconKey: "green-veg-bowl" },
        ]
      : [
          { text: "Add paneer or tofu if you need more protein.", iconKey: "paneer-tofu" },
          { text: "Drink a glass of water with the meal.", iconKey: "water-glass" },
        ],
    scoringMode: "deterministic",
  });
}
