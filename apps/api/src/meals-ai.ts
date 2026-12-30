import {
  bloatRiskSchema,
  computeMealBloatRisk,
  foodIconKeySchema,
  matchIndianFood,
  mealAnalysisSchema,
  mealItemSchema,
  type AnalyzeMealInput,
  type CreateMealInput,
  type Diet,
  type FoodIconKey,
  type MealAnalysis,
  type MealSuggestion,
  type UserProfile,
} from "@pelican/shared";
import { z } from "zod";
import { deepseekApiKey, deepseekJson, toImageDataUrl, type ChatMessage } from "./deepseek.js";

function mealVisionProvider(): "deepseek" | "openai" | "xai" {
  const value = process.env.MEAL_VISION_PROVIDER?.trim().toLowerCase();
  if (value === "openai" || value === "xai") {
    return value;
  }
  return "deepseek";
}

async function mealVisionJson(input: {
  provider: "deepseek" | "openai" | "xai";
  messages: ChatMessage[];
}): Promise<unknown> {
  if (input.provider === "deepseek") {
    return deepseekJson({
      timeoutMs: 25_000,
      temperature: 0.2,
      maxTokens: 1800,
      messages: input.messages,
    });
  }
  const apiKey =
    input.provider === "openai" ? process.env.OPENAI_API_KEY : process.env.XAI_API_KEY;
  if (!apiKey) {
    return null;
  }
  const endpoint =
    input.provider === "openai"
      ? "https://api.openai.com/v1/chat/completions"
      : "https://api.x.ai/v1/chat/completions";
  const model = input.provider === "openai" ? "gpt-4o-mini" : "grok-2-vision-latest";
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      signal: AbortSignal.timeout(25_000),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: input.messages,
      }),
    });
    if (!response.ok) {
      return null;
    }
    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content;
    return content ? JSON.parse(content) : null;
  } catch {
    return null;
  }
}

const suggestionInputSchema = z.union([
  z.string().min(1),
  z.object({
    text: z.string().min(1),
    iconKey: z.string().nullable().optional(),
  }),
]);

const mealVisionSchema = z.object({
  items: z.array(
    z.object({
      name: z.string().min(1),
      portion: z.union([z.string(), z.number()]).optional(),
      calories: z.coerce.number(),
      proteinGrams: z.coerce.number().optional(),
      protein: z.coerce.number().optional(),
      carbGrams: z.coerce.number().optional(),
      carbs: z.coerce.number().optional(),
      fatGrams: z.coerce.number().optional(),
      fat: z.coerce.number().optional(),
      candidates: z
        .array(z.object({ name: z.string(), confidence: z.coerce.number() }))
        .optional(),
    }),
  ),
  totals: z
    .object({
      calories: z.coerce.number().optional(),
      proteinGrams: z.coerce.number().optional(),
      protein: z.coerce.number().optional(),
      carbGrams: z.coerce.number().optional(),
      carbs: z.coerce.number().optional(),
      fatGrams: z.coerce.number().optional(),
      fat: z.coerce.number().optional(),
      sodiumMg: z.coerce.number().optional(),
    })
    .optional(),
  calories: z.coerce.number().optional(),
  proteinGrams: z.coerce.number().optional(),
  carbGrams: z.coerce.number().optional(),
  fatGrams: z.coerce.number().optional(),
  sodiumMg: z.coerce.number().optional(),
  bloatRisk: z.string().optional(),
  summary: z.string().optional(),
  suggestions: z.array(suggestionInputSchema).optional(),
});

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function clampNonNeg(value: number): number {
  return Math.max(0, value);
}

export function inferFoodIconKey(text: string): FoodIconKey | null {
  const value = text.toLowerCase();
  if (/\b(paneer|tofu)\b/.test(value)) return "paneer-tofu";
  if (/\b(milk|doodh)\b/.test(value)) return "milk-bottle";
  if (/\b(curd|yogurt|yoghurt|dahi)\b/.test(value)) return "curd-bowl";
  if (/\bbanana\b/.test(value)) return "banana";
  if (/\beggs?\b/.test(value)) return "eggs";
  if (/\brajma\b/.test(value)) return "rajma-rice";
  if (/\b(omelette|egg white)\b/.test(value)) return "omelette";
  if (/\b(dal|daal|rice|khichdi)\b/.test(value)) return "dal-rice-bowl";
  if (/\b(water|hydrat)/.test(value)) return "water-glass";
  if (/\b(oats|oatmeal)\b/.test(value)) return "oats";
  if (/\b(roti|chapati)\b/.test(value)) return "roti";
  if (/\bchicken\b/.test(value)) return "chicken";
  if (/\bpeanut\b/.test(value)) return "peanut-butter";
  if (/\b(nuts|almond)\b/.test(value)) return "nuts";
  if (/\bsprouts?\b/.test(value)) return "sprouts";
  if (/\b(shake|smoothie)\b/.test(value)) return "shake";
  if (/\bpoha\b/.test(value)) return "poha";
  if (/\b(salad|chickpea|chana)\b/.test(value)) return "salad";
  if (/\b(greens|sabzi|vegetable|spinach|palak|broccoli|cucumber)\b/.test(value)) {
    return "green-veg-bowl";
  }
  return null;
}

function normalizeSuggestion(
  value: z.infer<typeof suggestionInputSchema>,
): MealSuggestion | null {
  if (typeof value === "string") {
    const text = value.trim();
    return text ? { text, iconKey: inferFoodIconKey(text) } : null;
  }
  const text = value.text.trim();
  if (!text) {
    return null;
  }
  const parsedKey = foodIconKeySchema.safeParse(value.iconKey);
  return {
    text,
    iconKey: parsedKey.success ? parsedKey.data : inferFoodIconKey(text),
  };
}

function dietRules(diet: Diet | null | undefined): string {
  if (diet === "vegan") {
    return "The user is vegan. Do not suggest meat, fish, eggs, dairy, paneer, milk, curd, or honey.";
  }
  if (diet === "vegetarian") {
    return "The user is vegetarian. Do not suggest meat or fish. Dairy, paneer, milk, curd, and eggs only if eggs fit; prefer paneer, dal, curd, milk, tofu.";
  }
  if (diet === "pescatarian") {
    return "The user is pescatarian. Do not suggest meat other than fish or seafood.";
  }
  if (diet === "low-carb" || diet === "keto") {
    return "The user prefers lower-carb eating. Favor protein and vegetables over extra rice, roti, or sweets.";
  }
  return "Respect the user's diet if known. Do not assume they eat meat. Simple vegetarian-friendly Indian staples are welcome when they fit: dal, paneer, tofu, curd, milk, eggs, banana, roti, rice.";
}

function fallbackSuggestions(diet: Diet | null | undefined): MealSuggestion[] {
  if (diet === "vegan") {
    return [
      { text: "Add tofu or a scoop of dal for protein.", iconKey: "paneer-tofu" },
      { text: "Add a side of greens to keep the plate filling.", iconKey: "green-veg-bowl" },
    ];
  }
  return [
    { text: "Add paneer or tofu if you need more protein.", iconKey: "paneer-tofu" },
    { text: "Drink a glass of water with the meal.", iconKey: "water-glass" },
  ];
}

function fallbackAnalysis(input: {
  description?: string;
  diet?: Diet | null;
  calories?: number;
  proteinGrams?: number;
  carbGrams?: number;
  fatGrams?: number;
  sodiumMg?: number;
}): MealAnalysis {
  const calories = Math.round(input.calories ?? 420);
  const proteinGrams = round1(input.proteinGrams ?? 22);
  const carbGrams = round1(input.carbGrams ?? 40);
  const fatGrams = round1(input.fatGrams ?? 12);
  const sodiumMg = Math.round(input.sodiumMg ?? 480);
  const risk = computeMealBloatRisk({ sodiumMg, calories });
  const name = input.description?.trim() || "Logged meal";
  return mealAnalysisSchema.parse({
    items: [
      {
        name,
        portion: "1 serving",
        calories,
        proteinGrams,
        carbGrams,
        fatGrams,
      },
    ],
    totals: { calories, proteinGrams, carbGrams, fatGrams, sodiumMg },
    sodiumMg,
    bloatRisk: risk.risk,
    bloatScore: risk.score,
    bloatTip: risk.tip,
    summary: `${name}: about ${calories} kcal and ${proteinGrams} g protein.`,
    suggestions: fallbackSuggestions(input.diet),
    scoringMode: "deterministic",
  });
}

function normalizeAnalysis(
  raw: z.infer<typeof mealVisionSchema>,
  diet: Diet | null | undefined,
): MealAnalysis | null {
  const items = raw.items
    .map((item) => {
      const parsed = mealItemSchema.safeParse({
        name: item.name.trim(),
        portion:
          typeof item.portion === "number"
            ? String(item.portion)
            : item.portion?.trim() || "1 serving",
        calories: clampNonNeg(item.calories),
        proteinGrams: clampNonNeg(item.proteinGrams ?? item.protein ?? 0),
        carbGrams: clampNonNeg(item.carbGrams ?? item.carbs ?? 0),
        fatGrams: clampNonNeg(item.fatGrams ?? item.fat ?? 0),
        candidates: item.candidates,
      });
      if (!parsed.success) {
        return null;
      }
      // Alternatives are uncertainty, not permission to replace the primary food.
      const matched = matchIndianFood(parsed.data.name);
      if (!matched) {
        return parsed.data;
      }
      return {
        ...parsed.data,
        name: parsed.data.name,
        portion: parsed.data.portion || matched.serving,
        iconKey: matched.iconKey,
        oily: matched.cooking === "fried" || matched.cooking === "oily",
        sweet: matched.sweet,
        foodId: matched.id,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  if (items.length === 0) {
    return null;
  }

  const summed = items.reduce(
    (acc, item) => ({
      calories: acc.calories + item.calories,
      proteinGrams: acc.proteinGrams + item.proteinGrams,
      carbGrams: acc.carbGrams + item.carbGrams,
      fatGrams: acc.fatGrams + item.fatGrams,
    }),
    { calories: 0, proteinGrams: 0, carbGrams: 0, fatGrams: 0 },
  );

  const calories = Math.round(summed.calories);
  const proteinGrams = round1(summed.proteinGrams);
  const carbGrams = round1(summed.carbGrams);
  const fatGrams = round1(summed.fatGrams);
  const matchedSodium = items.reduce((sum, item) => {
    const food = item.foodId ? matchIndianFood(item.name) : null;
    return sum + (food ? food.sodiumMg * item.calories / Math.max(1, food.calories) : 0);
  }, 0);
  const sodiumMg = Math.round(
    raw.totals?.sodiumMg ?? raw.sodiumMg ?? matchedSodium,
  );
  const computed = computeMealBloatRisk({ sodiumMg, calories });
  const riskParsed = bloatRiskSchema.safeParse(raw.bloatRisk);
  const names = items.map((item) => item.name).join(", ");
  const summary =
    raw.summary?.trim() ||
    `You're eating ${names}, about ${calories} kcal and ${proteinGrams} g protein.`;
  const suggestions = (raw.suggestions ?? [])
    .map(normalizeSuggestion)
    .filter((item): item is MealSuggestion => item !== null)
    .slice(0, 5);

  const parsed = mealAnalysisSchema.safeParse({
    items,
    totals: { calories, proteinGrams, carbGrams, fatGrams, sodiumMg },
    sodiumMg,
    bloatRisk: riskParsed.success ? riskParsed.data : computed.risk,
    bloatScore: computed.score,
    bloatTip: computed.tip,
    summary,
    suggestions: suggestions.length > 0 ? suggestions : fallbackSuggestions(diet),
    scoringMode: "vision",
  });
  return parsed.success ? parsed.data : null;
}

export async function analyzeMealPhoto(input: {
  user: UserProfile;
  payload: AnalyzeMealInput;
  consumedCalories: number;
  consumedProtein: number;
}): Promise<MealAnalysis> {
  const fallback = fallbackAnalysis({
    description: input.payload.description,
    diet: input.payload.diet,
  });

  if (input.payload.photoBase64 || input.payload.photoUrl) {
    // A failed scan has no recognized foods or nutrition. Do not manufacture a plate.
    fallback.items = [];
    fallback.totals = { calories: 0, proteinGrams: 0, carbGrams: 0, fatGrams: 0, sodiumMg: 0 };
    fallback.sodiumMg = 0;
    fallback.bloatScore = 0;
    fallback.bloatRisk = "low";
    fallback.bloatTip = "Food and nutrition could not be identified.";
    fallback.suggestions = [];
    fallback.summary = "Photo analysis is unavailable. Try again or enter the foods on your plate.";
  }

  const providerReady =
    mealVisionProvider() === "deepseek"
      ? Boolean(deepseekApiKey())
      : Boolean(
          mealVisionProvider() === "openai"
            ? process.env.OPENAI_API_KEY
            : process.env.XAI_API_KEY,
        );
  if (!providerReady) {
    console.info("[meal] vision ran=false reason=no-key");
    if (input.payload.photoBase64 || input.payload.photoUrl) {
      return {
        ...fallback,
        summary:
          "Photo analysis is unavailable right now. Try again or enter the foods on your plate.",
      };
    }
    return fallback;
  }

  const image =
    (input.payload.photoBase64 ? toImageDataUrl(input.payload.photoBase64) : null) ??
    (input.payload.photoUrl ? toImageDataUrl(input.payload.photoUrl) : null);

  if ((input.payload.photoBase64 || input.payload.photoUrl) && !image && !input.payload.description) {
    return {
      ...fallback,
      summary: "The meal photo could not be read. Try another photo or log the meal manually.",
    };
  }

  if (!image && !input.payload.description) {
    return fallback;
  }

  const remainingCalories =
    input.user.dailyCalories != null
      ? Math.max(0, input.user.dailyCalories - input.consumedCalories)
      : null;
  const remainingProtein =
    input.user.proteinGrams != null
      ? Math.max(0, input.user.proteinGrams - input.consumedProtein)
      : null;

  const system = [
    "You are Pelican's meal analyst. List every distinct item separately.",
    "Identify only visible foods. Never infer foods from diet, meal history, or suggestions. Leave uncertain items named descriptively (for example, unidentified curry) and provide candidates. If the photo is not usable, return an empty items array. Potato curry is not paneer; puffed fried puri is not roti; halwa is a sweet dish, not curd. List rice separately when visible.",
    "Before naming an item, note color, texture, and shape. Flag fried or oily items and sweet dishes.",
    "Do not collapse a plate into one dish. Aloo curry, poori, and halwa are three items, not dal.",
    "Reply with JSON only, using this shape:",
    '{"items":[{"name":"aloo sabzi","portion":"1 katori","calories":180,"proteinGrams":3,"carbGrams":24,"fatGrams":8,"candidates":[{"name":"aloo sabzi","confidence":0.82},{"name":"aloo gobi","confidence":0.11},{"name":"mix veg","confidence":0.07}]}],"totals":{"calories":740,"proteinGrams":12,"carbGrams":100,"fatGrams":32,"sodiumMg":780},"summary":"Aloo curry, poori and suji halwa","suggestions":[{"text":"Replace poori with 2 roti","iconKey":"roti"}]}',
    "Example plate: golden potato cubes in a thin gravy, two puffed fried breads, and a sweet brown semolina pudding. Items: aloo sabzi, poori, suji halwa.",
    "iconKey must be one of green-veg-bowl, milk-bottle, paneer-tofu, banana, curd-bowl, dal-rice-bowl, eggs, water-glass, oats, roti, chicken, peanut-butter, nuts, sprouts, shake, salad, fruit-bowl, poha, rajma-rice, omelette, or null when nothing fits.",
    "Use constructive, non-shaming language. Estimate portions honestly.",
    dietRules(input.payload.diet),
    `User goal: ${input.user.goal ?? "unspecified"}. Daily calories ${input.user.dailyCalories ?? "unknown"}, protein ${input.user.proteinGrams ?? "unknown"}g.`,
    `Already eaten today: ${input.consumedCalories} kcal and ${input.consumedProtein} g protein.`,
    remainingCalories != null ? `Remaining calories today: about ${remainingCalories}.` : "",
    remainingProtein != null ? `Remaining protein today: about ${remainingProtein} g.` : "",
    "Suggestions must be concrete swaps or add-ons tied to leanness/debloat, protein target, and remaining calories. Favor simple affordable vegetarian-friendly Indian staples when they fit, without assuming diet.",
  ]
    .filter(Boolean)
    .join(" ");

  const userContent = image
    ? [
        {
          type: "text" as const,
          text: input.payload.description
            ? `Analyze this meal photo. Extra note: ${input.payload.description}`
            : "Analyze this meal photo. Identify every food item.",
        },
        { type: "image_url" as const, image_url: { url: image, detail: "high" as const } },
      ]
    : `Analyze this meal description and estimate nutrition: ${input.payload.description}`;

  const provider = mealVisionProvider();
  console.info(`[meal] vision provider=${provider} image=${Boolean(image)}`);
  const raw = await mealVisionJson({
    provider,
    messages: [
      { role: "system", content: system },
      { role: "user", content: userContent },
    ],
  });
  console.info(`[meal] vision ran=${Boolean(raw)} provider=${provider}`);

  const parsed = mealVisionSchema.safeParse(raw);
  const analyzed = parsed.success
    ? normalizeAnalysis(parsed.data, input.payload.diet)
    : null;
  if (analyzed) {
    return { ...analyzed, scoringMode: image ? "vision" : "deterministic" };
  }
  if (image) {
    return {
      ...fallback,
      summary:
        "The photo could not be read clearly. Try another photo or enter the foods on your plate.",
    };
  }
  return fallback;
}

export function scaleMealAnalysis(
  analysis: MealAnalysis,
  multiplier: number,
): MealAnalysis {
  const factor = Math.max(0.25, Math.min(4, multiplier));
  const items = analysis.items.map((item) => ({
    ...item,
    calories: round1(item.calories * factor),
    proteinGrams: round1(item.proteinGrams * factor),
    carbGrams: round1(item.carbGrams * factor),
    fatGrams: round1(item.fatGrams * factor),
  }));
  const totals = {
    calories: Math.round(analysis.totals.calories * factor),
    proteinGrams: round1(analysis.totals.proteinGrams * factor),
    carbGrams: round1(analysis.totals.carbGrams * factor),
    fatGrams: round1(analysis.totals.fatGrams * factor),
    sodiumMg: Math.round(analysis.totals.sodiumMg * factor),
  };
  const risk = computeMealBloatRisk({
    sodiumMg: totals.sodiumMg,
    calories: totals.calories,
  });
  return {
    ...analysis,
    items,
    totals,
    sodiumMg: totals.sodiumMg,
    bloatRisk: risk.risk,
    bloatScore: risk.score,
    bloatTip: risk.tip,
  };
}

export function mealInputFromAnalysis(
  analysis: MealAnalysis,
  extras: { name?: string; date?: string },
): Required<
  Pick<
    CreateMealInput,
    "name" | "calories" | "proteinGrams" | "carbGrams" | "fatGrams" | "sodiumMg"
  >
> & { date?: string } {
  return {
    name: extras.name ?? analysis.items.map((item) => item.name).join(", "),
    calories: analysis.totals.calories,
    proteinGrams: analysis.totals.proteinGrams,
    carbGrams: analysis.totals.carbGrams,
    fatGrams: analysis.totals.fatGrams,
    sodiumMg: analysis.totals.sodiumMg,
    date: extras.date,
  };
}

export function hasCompleteMacros(input: CreateMealInput): boolean {
  return (
    input.calories != null &&
    input.proteinGrams != null &&
    input.carbGrams != null &&
    input.fatGrams != null &&
    input.sodiumMg != null
  );
}
