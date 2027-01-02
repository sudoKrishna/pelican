import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import {
  lookupWorldFood,
  matchIndianFood,
  mealDescriptionKey,
  rankIndianFoodCandidates,
  sanityFoodId,
  type MealItemDescription,
} from "@pelican/shared";
import { MEAL_EVAL_FIXTURES } from "./meal-eval-fixtures.js";
import { analyzeMealPhoto } from "./meals-ai.js";
import type { UserProfile } from "@pelican/shared";

export type EvalScore = {
  precision: number;
  recall: number;
  top3: number;
  photos: number;
};

function idsFromLabels(labels: string[]): string[] {
  return labels.map((label) => {
    const text = label.replaceAll("-", " ");
    return matchIndianFood(text)?.id ?? lookupWorldFood(text)?.id ?? label;
  });
}

export function scorePredictions(
  expected: string[],
  predicted: string[],
  top3: string[][],
): { precision: number; recall: number; top3: number } {
  const expectedSet = new Set(expected);
  const predictedSet = new Set(predicted);
  const hit = [...predictedSet].filter((id) => expectedSet.has(id)).length;
  const topHit = expected.filter((id, index) => (top3[index] ?? []).includes(id)).length;
  return {
    precision: predictedSet.size ? hit / predictedSet.size : 0,
    recall: expectedSet.size ? hit / expectedSet.size : 0,
    top3: expected.length ? topHit / expected.length : 0,
  };
}

export function resolveFixture(fixture: (typeof MEAL_EVAL_FIXTURES)[number]): {
  predicted: string[];
  top3: string[][];
} {
  const predicted: string[] = [];
  const top3: string[][] = [];
  fixture.stage1.items.forEach((item, index) => {
    const description: MealItemDescription = item;
    const ranked = rankIndianFoodCandidates(description, 30);
    const choice = fixture.stage2.choices.find((row) => row.index === index)?.dish_id ?? null;
    const foodId = sanityFoodId(description, choice) ?? ranked[0]?.id ?? "unknown";
    predicted.push(foodId);
    top3.push([foodId, ...ranked.slice(0, 3).map((food) => food.id)]);
  });
  return { predicted, top3 };
}

export function evaluateFixtures(): EvalScore {
  let precision = 0;
  let recall = 0;
  let top3 = 0;
  for (const fixture of MEAL_EVAL_FIXTURES) {
    const resolved = resolveFixture(fixture);
    const score = scorePredictions(fixture.labels, resolved.predicted, resolved.top3);
    precision += score.precision;
    recall += score.recall;
    top3 += score.top3;
  }
  const photos = MEAL_EVAL_FIXTURES.length;
  return {
    precision: precision / photos,
    recall: recall / photos,
    top3: top3 / photos,
    photos,
  };
}

function parseLabel(filename: string): string[] {
  const stem = filename.replace(/\.[^.]+$/, "");
  const label = stem.split("__")[0] ?? stem;
  return idsFromLabels(label.split("+").map((part) => part.trim()).filter(Boolean));
}

export async function evaluatePhotoFolder(dir: string): Promise<EvalScore> {
  const files = (await readdir(dir)).filter((file) => /\.(jpe?g|png|webp)$/i.test(file));
  let precision = 0;
  let recall = 0;
  let top3 = 0;
  for (const file of files) {
    const expected = parseLabel(file);
    const bytes = await readFile(path.join(dir, file));
    const analysis = await analyzeMealPhoto({
      user: {} as UserProfile,
      payload: { photoBase64: bytes.toString("base64") },
      consumedCalories: 0,
      consumedProtein: 0,
    });
    const predicted = analysis.items.map((item) => item.foodId ?? item.name);
    const candidateIds = analysis.items.map((item) => [
      item.foodId ?? "",
      ...(item.candidates ?? []).map((candidate) => candidate.foodId ?? candidate.name),
    ]);
    const score = scorePredictions(expected, predicted, candidateIds);
    precision += score.precision;
    recall += score.recall;
    top3 += score.top3;
    console.info(
      `[meal-eval] ${file} expected=${expected.join("+")} predicted=${predicted.join("+")} key=${analysis.items.map((item) => item.description ?? mealDescriptionKey({ nameHint: item.name })).join("|")}`,
    );
  }
  const photos = files.length || 1;
  return {
    precision: precision / photos,
    recall: recall / photos,
    top3: top3 / photos,
    photos: files.length,
  };
}
