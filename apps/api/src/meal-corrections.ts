import { prisma } from "@pelican/db";
import type { MealCorrectionCount } from "@pelican/shared";
import { storeMode } from "./runtime.js";

type StoredCorrection = MealCorrectionCount & { userId: string };

const memory: StoredCorrection[] = [];

export function resetMealCorrections(): void {
  memory.length = 0;
}

export async function listMealCorrections(userId: string): Promise<MealCorrectionCount[]> {
  if ((await storeMode()) === "memory") {
    return memory
      .filter((row) => row.userId === userId)
      .map(({ descriptionKey, toFoodId, count }) => ({ descriptionKey, toFoodId, count }));
  }
  const rows = await prisma.mealCorrection.findMany({ where: { userId } });
  return rows.map((row) => ({
    descriptionKey: row.descriptionKey,
    toFoodId: row.toFoodId,
    count: row.count,
  }));
}

export async function recordMealCorrection(input: {
  userId: string;
  descriptionKey: string;
  toFoodId: string;
}): Promise<MealCorrectionCount> {
  if ((await storeMode()) === "memory") {
    const existing = memory.find(
      (row) =>
        row.userId === input.userId &&
        row.descriptionKey === input.descriptionKey &&
        row.toFoodId === input.toFoodId,
    );
    if (existing) {
      existing.count += 1;
      return {
        descriptionKey: existing.descriptionKey,
        toFoodId: existing.toFoodId,
        count: existing.count,
      };
    }
    const created = { ...input, count: 1 };
    memory.push(created);
    return {
      descriptionKey: created.descriptionKey,
      toFoodId: created.toFoodId,
      count: created.count,
    };
  }

  const row = await prisma.mealCorrection.upsert({
    where: {
      userId_descriptionKey_toFoodId: {
        userId: input.userId,
        descriptionKey: input.descriptionKey,
        toFoodId: input.toFoodId,
      },
    },
    create: {
      userId: input.userId,
      descriptionKey: input.descriptionKey,
      toFoodId: input.toFoodId,
      count: 1,
    },
    update: { count: { increment: 1 } },
  });
  return {
    descriptionKey: row.descriptionKey,
    toFoodId: row.toFoodId,
    count: row.count,
  };
}
