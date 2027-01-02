import {
  computeMealBloatRisk,
  describeMealItem,
  estimatePortionGrams,
  foodById,
  matchIndianFood,
  mealAnalysisSchema,
  mealDescriptionKey,
  mealItemFromFood,
  preferredCorrection,
  rankIndianFoodCandidates,
  lookupWorldFood,
  sanityFoodId,
  type AnalyzeMealInput,
  type WorldFood,
  type Diet,
  type MealAnalysis,
  type MealCorrectionCount,
  type MealItem,
  type MealItemDescription,
  type MealSuggestion,
} from "@pelican/shared";
import { z } from "zod";
import { deepseekApiKey, deepseekJson, type ChatMessage } from "./deepseek.js";
import { geminiApiKey, geminiJson } from "./gemini.js";

export type MealVisionProvider = "gemini" | "deepseek" | "openai" | "xai";

const stage1ItemSchema = z.object({
  color: z.string().optional(),
  texture: z.string().optional(),
  shape: z.string().optional(),
  container: z.string().optional(),
  cooking: z.string().optional(),
  taste: z.string().optional(),
  portion: z.union([z.string(), z.number()]).optional(),
  grams: z.coerce.number().optional(),
  name: z.string().optional(),
  nameHint: z.string().optional(),
  calories: z.coerce.number().optional(),
  proteinGrams: z.coerce.number().optional(),
  carbGrams: z.coerce.number().optional(),
  fatGrams: z.coerce.number().optional(),
});

const stage1Schema = z.object({
  items: z.array(stage1ItemSchema).default([]),
  summary: z.string().optional(),
  suggestions: z
    .array(z.union([z.string(), z.object({ text: z.string(), iconKey: z.string().nullable().optional() })]))
    .optional(),
});

const stage2Schema = z.object({
  choices: z
    .array(
      z.object({
        index: z.coerce.number().optional(),
        dish_id: z.string().optional(),
        dishId: z.string().optional(),
        confidence: z.coerce.number().optional(),
        not_indian: z.boolean().optional(),
        notIndian: z.boolean().optional(),
        open_name: z.string().optional(),
        openName: z.string().optional(),
        runner_up_confidence: z.coerce.number().optional(),
      }),
    )
    .default([]),
});

const PROVIDER_ORDER: MealVisionProvider[] = ["gemini", "deepseek", "openai", "xai"];

export function mealVisionProvider(): MealVisionProvider {
  const value = process.env.MEAL_VISION_PROVIDER?.trim().toLowerCase();
  if (value === "openai" || value === "xai" || value === "deepseek" || value === "gemini") {
    return value;
  }
  return "gemini";
}

function providerKey(provider: MealVisionProvider): string | null {
  if (provider === "gemini") return geminiApiKey();
  if (provider === "deepseek") return deepseekApiKey();
  const key = provider === "openai" ? process.env.OPENAI_API_KEY : process.env.XAI_API_KEY;
  return key?.trim() || null;
}

export function mealProviderReady(provider = mealVisionProvider()): boolean {
  if (providerKey(provider)) return true;
  if (provider !== "gemini" && process.env.MEAL_VISION_PROVIDER) return false;
  return PROVIDER_ORDER.some((candidate) => Boolean(providerKey(candidate)));
}

export function ensembleProvider(primary: MealVisionProvider): MealVisionProvider | null {
  if (process.env.MEAL_VISION_ENSEMBLE !== "true") return null;
  return PROVIDER_ORDER.find((provider) => provider !== primary && Boolean(providerKey(provider))) ?? null;
}

function fallbackProviders(primary: MealVisionProvider): MealVisionProvider[] {
  if (primary !== "gemini" && process.env.MEAL_VISION_PROVIDER) {
    return [primary];
  }
  return [primary, ...PROVIDER_ORDER.filter((provider) => provider !== primary)];
}

export async function mealVisionJson(input: {
  provider: MealVisionProvider;
  messages: ChatMessage[];
  maxTokens?: number;
  pro?: boolean;
}): Promise<unknown> {
  if (input.provider === "gemini") {
    return geminiJson({ messages: input.messages, pro: input.pro });
  }
  if (input.provider === "deepseek") {
    return deepseekJson({
      timeoutMs: 25_000,
      temperature: 0.1,
      maxTokens: input.maxTokens ?? 1800,
      messages: input.messages,
    });
  }
  const apiKey = providerKey(input.provider);
  if (!apiKey) return null;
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
        temperature: 0.1,
        response_format: { type: "json_object" },
        messages: input.messages,
      }),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content;
    return content ? JSON.parse(content) : null;
  } catch {
    return null;
  }
}

function portionText(value: string | number | undefined): string {
  if (typeof value === "number") return String(value);
  return value?.trim() || "1 serving";
}

function toDescription(item: z.infer<typeof stage1ItemSchema>): MealItemDescription {
  return {
    color: item.color,
    texture: item.texture,
    shape: item.shape,
    container: item.container,
    cooking: item.cooking,
    taste: item.taste,
    portion: portionText(item.portion),
    grams: item.grams,
    nameHint: item.nameHint ?? item.name,
  };
}

function contextLine(payload: AnalyzeMealInput): string {
  return [
    payload.mealSlot ? `Meal slot: ${payload.mealSlot}.` : "",
    payload.cuisine ? `Cuisine hint: ${payload.cuisine} Indian.` : "",
    payload.hints?.length ? `Earlier corrections: ${payload.hints.join(", ")}.` : "",
    payload.description ? `User note: ${payload.description}.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

function imageParts(images: string[]): ChatMessage["content"] {
  return [
    {
      type: "text",
      text: "Segment this plate. A second image, if present, is another angle of the same meal.",
    },
    ...images.map((url) => ({
      type: "image_url" as const,
      image_url: { url, detail: "high" as const },
    })),
  ];
}

function itemFromChoice(input: {
  description: MealItemDescription;
  foodId: string | null;
  confidence: number;
  candidates: Array<{ name: string; confidence: number; foodId?: string }>;
}): MealItem | null {
  const food = foodById(input.foodId) ?? matchIndianFood(input.description.nameHint ?? "");
  if (!food) {
    const name = input.description.nameHint?.trim();
    if (!name) return null;
    return {
      name,
      portion: input.description.portion ?? "1 serving",
      grams: estimatePortionGrams(input.description),
      calories: 0,
      proteinGrams: 0,
      carbGrams: 0,
      fatGrams: 0,
      confidence: input.confidence,
      checkThis: true,
      estimate: false,
      nutritionSource: "none",
      description: mealDescriptionKey(input.description),
      candidates: input.candidates,
    };
  }
  const base = mealItemFromFood(food);
  const grams = estimatePortionGrams({ ...input.description, food });
  const servingGrams = estimatePortionGrams({ portion: food.serving, food });
  const scale = servingGrams > 0 ? grams / servingGrams : 1;
  return {
    ...base,
    portion: `${input.description.portion ?? food.serving} · ${grams} g`,
    grams,
    calories: Math.round(food.calories * scale),
    proteinGrams: Math.round(food.proteinGrams * scale * 10) / 10,
    carbGrams: Math.round(food.carbGrams * scale * 10) / 10,
    fatGrams: Math.round(food.fatGrams * scale * 10) / 10,
    sodiumMg: Math.round(food.sodiumMg * scale),
    confidence: input.confidence,
    checkThis: input.confidence < 0.62,
    estimate: true,
    nutritionSource: "indian",
    description: mealDescriptionKey(input.description),
    candidates: input.candidates,
  };
}

function itemFromWorldFood(input: {
  food: WorldFood;
  description: MealItemDescription;
  confidence: number;
  source: "usda" | "open-food-facts";
}): MealItem {
  const grams = input.description.grams && input.description.grams > 0
    ? Math.round(input.description.grams)
    : input.food.grams;
  const scale = input.food.grams > 0 ? grams / input.food.grams : 1;
  return {
    name: input.food.name,
    portion: `${input.description.portion ?? input.food.serving} · ${grams} g`,
    grams,
    calories: Math.round(input.food.calories * scale),
    proteinGrams: Math.round(input.food.proteinGrams * scale * 10) / 10,
    carbGrams: Math.round(input.food.carbGrams * scale * 10) / 10,
    fatGrams: Math.round(input.food.fatGrams * scale * 10) / 10,
    sodiumMg: Math.round(input.food.sodiumMg * scale),
    foodId: input.food.id,
    confidence: input.confidence,
    checkThis: input.confidence < 0.62,
    estimate: true,
    nutritionSource: input.source,
    description: mealDescriptionKey(input.description),
  };
}

async function openFoodFactsLookup(name: string): Promise<WorldFood | null> {
  try {
    const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(name)}&search_simple=1&action=process&json=1&page_size=1`;
    const response = await fetch(url, { signal: AbortSignal.timeout(8_000) });
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      products?: Array<{
        product_name?: string;
        nutriments?: Record<string, number | undefined>;
      }>;
    };
    const product = payload.products?.[0];
    const nutrients = product?.nutriments;
    const kcal = nutrients?.["energy-kcal_100g"];
    if (!product?.product_name || kcal == null) return null;
    return {
      id: `off-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      name: product.product_name,
      aliases: [name],
      serving: "100 g",
      grams: 100,
      calories: Math.round(kcal),
      proteinGrams: Number(nutrients?.proteins_100g ?? 0),
      carbGrams: Number(nutrients?.carbohydrates_100g ?? 0),
      fatGrams: Number(nutrients?.fat_100g ?? 0),
      sodiumMg: Math.round(Number(nutrients?.sodium_100g ?? 0) * 1000),
      fdcId: 0,
      source: "open-food-facts",
    };
  } catch {
    return null;
  }
}

function analysisFromItems(
  items: MealItem[],
  diet: Diet | null | undefined,
  suggestions: MealSuggestion[],
): MealAnalysis | null {
  if (items.length === 0) return null;
  const totals = items.reduce(
    (sum, item) => ({
      calories: sum.calories + item.calories,
      proteinGrams: sum.proteinGrams + item.proteinGrams,
      carbGrams: sum.carbGrams + item.carbGrams,
      fatGrams: sum.fatGrams + item.fatGrams,
      sodiumMg: sum.sodiumMg + (item.sodiumMg ?? 0),
    }),
    { calories: 0, proteinGrams: 0, carbGrams: 0, fatGrams: 0, sodiumMg: 0 },
  );
  totals.calories = Math.round(totals.calories);
  totals.sodiumMg = Math.round(totals.sodiumMg);
  const risk = computeMealBloatRisk(totals);
  const confidence =
    items.reduce((sum, item) => sum + (item.confidence ?? 0.5), 0) / items.length;
  const parsed = mealAnalysisSchema.safeParse({
    items,
    totals,
    sodiumMg: totals.sodiumMg,
    bloatRisk: risk.risk,
    bloatScore: risk.score,
    bloatTip: risk.tip,
    summary: `${items.map((item) => item.name).join(", ")}. Estimated from the listed portions.`,
    suggestions:
      suggestions.length > 0
        ? suggestions
        : [{ text: "Review any item marked Check this before logging.", iconKey: null }],
    scoringMode: "vision",
    confidence: Math.round(confidence * 100) / 100,
  });
  void diet;
  return parsed.success ? parsed.data : null;
}

async function recognizeWithProvider(input: {
  provider: MealVisionProvider;
  images: string[];
  payload: AnalyzeMealInput;
  corrections: MealCorrectionCount[];
  pro?: boolean;
}): Promise<MealAnalysis | null> {
  const stage1Raw = await mealVisionJson({
    provider: input.provider,
    pro: input.pro,
    messages: [
      {
        role: "system",
        content: [
          "You are Pelican's plate segmenter. Do not name a final dish unless you are describing visible attributes.",
          "Split the plate into distinct items. For each item describe color, texture, shape, container (katori, plate, glass), cooking method, and sweet vs savory, then estimate portion and grams. Examples: 1 katori, 2 rotis, a half plate.",
          "Use reference sizes: standard thali about 26 cm, katori about 150 ml, roti about 15 cm.",
          "A yellow liquid with potato cubes is a potato sabzi, not dal. A puffed golden fried round bread is poori or bhatura. A glossy orange or brown grainy sweet in ghee is halwa.",
          "Reply with JSON only:",
          '{"items":[{"color":"yellow","texture":"thin gravy","shape":"potato cubes","container":"katori","cooking":"oily","taste":"savory","portion":"1 katori","grams":150,"nameHint":"potato curry"}]}',
          contextLine(input.payload),
        ]
          .filter(Boolean)
          .join(" "),
      },
      { role: "user", content: imageParts(input.images) },
    ],
  });
  const stage1 = stage1Schema.safeParse(stage1Raw);
  if (!stage1.success || stage1.data.items.length === 0) {
    return null;
  }

  const prepared = stage1.data.items.map((item, index) => {
    const description = toDescription(item);
    const ranked = rankIndianFoodCandidates(description, 30, input.payload.cuisine);
    return { index, description, ranked };
  });

  const stage2Raw = await mealVisionJson({
    provider: input.provider,
    pro: input.pro,
    maxTokens: 1200,
    messages: [
      {
        role: "system",
        content:
          'Choose one dish_id from each candidate list, or "unknown". If the food is not Indian, set not_indian true and open_name to the dish name. Reply with JSON only: {"choices":[{"index":0,"dish_id":"aloo-sabzi","confidence":0.86,"runner_up_confidence":0.4,"not_indian":false,"open_name":""}]}',
      },
      {
        role: "user",
        content: JSON.stringify({
          items: prepared.map((item) => ({
            index: item.index,
            description: describeMealItem(item.description),
            candidates: item.ranked.map((food) => ({
              dish_id: food.id,
              name: food.name,
              aliases: food.aliases.slice(0, 4),
            })),
          })),
        }),
      },
    ],
  });
  const stage2 = stage2Schema.safeParse(stage2Raw);
  const choices = stage2.success ? stage2.data.choices : [];

  const resolved: MealItem[] = [];
  let needsEscalation = false;
  for (const item of prepared) {
    const choice = choices.find((row) => (row.index ?? -1) === item.index) ?? choices[item.index];
    const rawId = choice?.dish_id ?? choice?.dishId ?? null;
    const allowed = new Set(item.ranked.map((food) => food.id));
    const closedId = rawId && rawId !== "unknown" && allowed.has(rawId) ? rawId : null;
    const preferred = preferredCorrection(input.corrections, mealDescriptionKey(item.description));
    const confidence = Math.max(0, Math.min(1, choice?.confidence ?? (closedId ? 0.7 : 0.4)));
    const runnerUp = choice?.runner_up_confidence ?? 0;
    const notIndian = Boolean(choice?.not_indian ?? choice?.notIndian);
    const weak = confidence < 0.62 || confidence - runnerUp < 0.12 || rawId === "unknown" || notIndian;
    if (weak) needsEscalation = true;
    if (notIndian || rawId === "unknown" || (!closedId && confidence < 0.62)) {
      const openName = (choice?.open_name ?? choice?.openName ?? item.description.nameHint ?? "").trim();
      const world = lookupWorldFood(openName);
      if (world) {
        resolved.push(itemFromWorldFood({ food: world, description: item.description, confidence, source: "usda" }));
        continue;
      }
      if (openName && (notIndian || rawId === "unknown")) {
        const off = await openFoodFactsLookup(openName);
        if (off) {
          resolved.push(itemFromWorldFood({ food: off, description: { ...item.description, nameHint: off.name }, confidence, source: "open-food-facts" }));
          continue;
        }
      }
    }
    const sanityId = sanityFoodId(item.description, preferred ?? closedId);
    const candidates = item.ranked.slice(0, 3).map((food, rank) => ({
      name: food.name,
      foodId: food.id,
      confidence: rank === 0 ? confidence : Math.max(0.05, confidence - 0.2 * (rank + 1)),
    }));
    if (sanityId && !candidates.some((candidate) => candidate.foodId === sanityId)) {
      const food = foodById(sanityId);
      if (food) candidates.unshift({ name: food.name, foodId: food.id, confidence });
    }
    const built = itemFromChoice({
      description: item.description,
      foodId: sanityId,
      confidence: preferred && preferred === sanityId ? Math.max(confidence, 0.8) : confidence,
      candidates: candidates.slice(0, 3),
    });
    if (built) resolved.push(built);
  }
  const items = resolved;
  if (needsEscalation && input.provider === "gemini" && !input.pro) {
    console.info("[meal] gemini escalate model=gemini-2.5-flash reason=low-confidence-or-close-candidates");
    const escalated = await recognizeWithProvider({ ...input, pro: true });
    if (escalated) return escalated;
  }

  const suggestions = (stage1.data.suggestions ?? [])
    .map((suggestion) =>
      typeof suggestion === "string"
        ? { text: suggestion, iconKey: null }
        : { text: suggestion.text, iconKey: null },
    )
    .filter((suggestion) => suggestion.text.trim())
    .slice(0, 3);

  return analysisFromItems(items, input.payload.diet, suggestions);
}

function mergeEnsemble(primary: MealAnalysis, secondary: MealAnalysis): MealAnalysis {
  const used = new Set<number>();
  const items = primary.items.map((item) => {
    const matchIndex = secondary.items.findIndex(
      (other, index) => !used.has(index) && other.foodId && other.foodId === item.foodId,
    );
    if (matchIndex >= 0) {
      used.add(matchIndex);
      return {
        ...item,
        confidence: Math.max(item.confidence ?? 0, secondary.items[matchIndex]?.confidence ?? 0),
        checkThis: false,
      };
    }
    const other = secondary.items.find((candidate, index) => {
      if (used.has(index)) return false;
      used.add(index);
      return true;
    });
    const candidates = [
      ...(item.candidates ?? []),
      ...(other?.foodId
        ? [{ name: other.name, foodId: other.foodId, confidence: other.confidence ?? 0.4 }]
        : []),
    ].slice(0, 3);
    return { ...item, checkThis: true, confidence: Math.min(item.confidence ?? 0.5, 0.55), candidates };
  });
  for (const [index, item] of secondary.items.entries()) {
    if (!used.has(index)) {
      items.push({ ...item, checkThis: true, confidence: item.confidence ?? 0.45 });
    }
  }
  return analysisFromItems(items, null, primary.suggestions) ?? primary;
}

export async function recognizeMealPhoto(input: {
  images: string[];
  payload: AnalyzeMealInput;
  corrections: MealCorrectionCount[];
}): Promise<MealAnalysis | null> {
  const primary = mealVisionProvider();
  const chain = fallbackProviders(primary).filter((provider) => Boolean(providerKey(provider)));
  if (chain.length === 0) {
    console.info(`[meal] vision ran=false provider=${primary} reason=no-key`);
    return null;
  }
  let firstResult: MealAnalysis | null = null;
  let used: MealVisionProvider | null = null;
  for (const provider of chain) {
    if (provider !== primary) {
      console.info(`[meal] vision fallback from=${primary} to=${provider} reason=missing-key-or-error`);
    }
    console.info(`[meal] vision provider=${provider} image=${input.images.length > 0} stage=1`);
    firstResult = await recognizeWithProvider({
      provider,
      images: input.images,
      payload: input.payload,
      corrections: input.corrections,
    });
    if (firstResult) {
      used = provider;
      break;
    }
    console.info(`[meal] vision provider=${provider} ran=false reason=error-or-empty`);
  }
  const second = used ? ensembleProvider(used) : null;
  const secondResult = second
    ? await recognizeWithProvider({
        provider: second,
        images: input.images,
        payload: input.payload,
        corrections: input.corrections,
      })
    : null;
  console.info(
    `[meal] vision ran=${Boolean(firstResult)} provider=${used ?? primary} ensemble=${second ?? "off"}`,
  );
  if (firstResult && secondResult) {
    return mergeEnsemble(firstResult, secondResult);
  }
  return firstResult;
}
