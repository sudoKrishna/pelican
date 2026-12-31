import { INDIAN_FOODS, matchIndianFood, type IndianFood } from "./indian-foods.js";

export type MealTaste = "sweet" | "savory" | "unknown";

export type MealItemDescription = {
  color?: string;
  texture?: string;
  shape?: string;
  container?: string;
  cooking?: string;
  taste?: MealTaste | string;
  portion?: string;
  grams?: number;
  nameHint?: string;
};

export type MealCorrectionCount = {
  descriptionKey: string;
  toFoodId: string;
  count: number;
};

export const MEAL_REFERENCE = {
  thaliCm: 26,
  katoriMl: 150,
  rotiCm: 15,
  rotiGrams: 40,
} as const;

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function describeMealItem(item: MealItemDescription): string {
  return [
    item.color,
    item.texture,
    item.shape,
    item.container,
    item.cooking,
    item.taste,
    item.portion,
    item.nameHint,
  ]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(" ");
}

export function mealDescriptionKey(item: MealItemDescription): string {
  return normalize(describeMealItem(item)).slice(0, 180);
}

function tokens(value: string): string[] {
  return normalize(value)
    .split(" ")
    .filter((token) => token.length >= 3);
}

function cookingScore(food: IndianFood, cooking: string | undefined): number {
  if (!cooking) return 0;
  const value = normalize(cooking);
  if (value.includes("fried") && food.cooking === "fried") return 8;
  if ((value.includes("oil") || value.includes("curry") || value.includes("gravy")) && food.cooking === "oily") {
    return 6;
  }
  if (value.includes("steam") && food.cooking === "steamed") return 6;
  if (value.includes("dry") && food.cooking === "dry") return 4;
  return 0;
}

export function rankIndianFoodCandidates(
  item: MealItemDescription,
  limit = 30,
  cuisine?: string | null,
): IndianFood[] {
  const text = describeMealItem(item);
  const needleTokens = new Set(tokens(text));
  const taste = normalize(item.taste ?? "");
  const scored = INDIAN_FOODS.map((food) => {
    let score = 0;
    const names = [food.name, ...food.aliases];
    for (const name of names) {
      const normalized = normalize(name);
      if (normalized && normalize(text).includes(normalized)) {
        score += 20 + normalized.length;
      }
      for (const token of tokens(name)) {
        if (needleTokens.has(token)) score += 4;
      }
    }
    if (taste === "sweet" && food.sweet) score += 12;
    if (taste === "savory" && !food.sweet) score += 6;
    if (taste === "sweet" && !food.sweet) score -= 8;
    score += cookingScore(food, item.cooking);
    const container = normalize(item.container ?? "");
    if (container.includes("katori") && /dal|sabzi|curry|rajma|chole|sambar|raita/.test(normalize(food.name))) {
      score += 3;
    }
    if (container.includes("glass") && /milk|lassi|chai|coffee|chaas|shake|falooda/.test(normalize(food.name + food.aliases.join(" ")))) {
      score += 6;
    }
    if (cuisine === "south" && /dosa|idli|sambar|uttapam|pongal|chutney|rasam/.test(normalize(food.name))) {
      score += 4;
    }
    if (cuisine === "north" && /roti|paratha|rajma|chole|paneer|dal/.test(normalize(food.name))) {
      score += 3;
    }
    return { food, score };
  });
  return scored
    .sort((a, b) => b.score - a.score || a.food.name.localeCompare(b.food.name))
    .slice(0, limit)
    .map((row) => row.food);
}

export function sanityFoodId(item: MealItemDescription, chosenId: string | null): string | null {
  const text = normalize(describeMealItem(item));
  const potato = /\b(potato|aloo|aalo)\b/.test(text) && /\b(cube|cubes|piece|pieces|chunk)\b/.test(text);
  const yellowLiquid = /\b(yellow|golden|orange)\b/.test(text) && /\b(liquid|gravy|curry|sabzi|wet)\b/.test(text);
  if (potato && (yellowLiquid || /\bgravy\b/.test(text) || /\bsabzi\b/.test(text))) {
    return "aloo-sabzi";
  }
  const puffed = /\b(puffed|puffy|balloon)\b/.test(text) || /\bpoori\b|\bpuri\b|\bbhatura\b/.test(text);
  const friedRound =
    /\b(fried|golden)\b/.test(text) && /\b(round|bread|disc|disk)\b/.test(text);
  const flatRoti = /\b(roti|chapati|phulka)\b/.test(text) && !puffed && !/\bfried\b/.test(text);
  if ((puffed || friedRound) && !flatRoti) {
    if (/\b(large|bhatura|bhature)\b/.test(text)) return "bhatura";
    return "poori";
  }
  const halwa =
    /\b(glossy|shiny)\b/.test(text) &&
    /\b(orange|brown|golden)\b/.test(text) &&
    /\b(grainy|semolina|suji|sooji|halwa|ghee)\b/.test(text);
  if (halwa || (/\bhalwa\b/.test(text) && /\b(sweet|ghee)\b/.test(text))) {
    if (/\b(carrot|gajar|orange)\b/.test(text) && !/\b(suji|sooji|semolina)\b/.test(text)) {
      return "gajar-halwa";
    }
    return "suji-halwa";
  }
  if (chosenId && INDIAN_FOODS.some((food) => food.id === chosenId)) {
    return chosenId;
  }
  return matchIndianFood(item.nameHint ?? "")?.id ?? null;
}

export function estimatePortionGrams(input: {
  portion?: string;
  container?: string;
  grams?: number;
  food?: IndianFood | null;
}): number {
  if (input.grams && input.grams > 0) {
    return Math.round(input.grams);
  }
  const text = normalize(`${input.portion ?? ""} ${input.container ?? ""}`);
  const count = Number(text.match(/(\d+(?:\.\d+)?)/)?.[1] ?? "1");
  if (/\bkatori\b/.test(text)) return Math.round(MEAL_REFERENCE.katoriMl * count);
  if (/\b(roti|chapati|phulka)\b/.test(text) || input.food?.id === "roti") {
    return Math.round(MEAL_REFERENCE.rotiGrams * count);
  }
  if (/\b(poori|puri)\b/.test(text) || input.food?.id === "poori") {
    return Math.round(35 * Math.max(count, input.food?.serving.includes("2") ? 2 : count));
  }
  if (/\bglass\b/.test(text)) return Math.round(200 * count);
  if (/\b(cup|bowl)\b/.test(text)) return Math.round(180 * count);
  if (/\b(piece|pieces)\b/.test(text)) return Math.round(40 * count);
  if (/\btbsp\b/.test(text)) return Math.round(15 * count);
  return 150;
}

export function preferredCorrection(
  corrections: MealCorrectionCount[],
  descriptionKey: string,
): string | null {
  const key = normalize(descriptionKey);
  const matches = corrections
    .filter((row) => row.count >= 2 && normalize(row.descriptionKey) === key)
    .sort((a, b) => b.count - a.count);
  return matches[0]?.toFoodId ?? null;
}

export function foodById(id: string | null | undefined): IndianFood | null {
  if (!id) return null;
  return INDIAN_FOODS.find((food) => food.id === id) ?? null;
}
