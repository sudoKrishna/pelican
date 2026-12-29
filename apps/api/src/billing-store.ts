import { prisma, type Prisma } from "@pelican/db";
import {
  mealPlanSchema,
  subscriptionSchema,
  type MealPlanRecord,
  type PlanId,
  type SubscriptionRecord,
  type SubscriptionStatus,
} from "@pelican/shared";
import { newId, storeMode } from "./runtime.js";

type StoredSubscription = SubscriptionRecord & {
  userId: string;
  dodoCustomerId?: string | null;
  dodoSubscriptionId?: string | null;
};

const memoryPlans: MealPlanRecord[] = [];
const memorySubs: StoredSubscription[] = [];
const memoryWebhooks = new Set<string>();

export function resetBillingMemory(): void {
  memoryPlans.length = 0;
  memorySubs.length = 0;
  memoryWebhooks.clear();
}

export async function claimWebhookId(id: string): Promise<boolean> {
  if ((await storeMode()) === "memory") {
    if (memoryWebhooks.has(id)) {
      return false;
    }
    memoryWebhooks.add(id);
    return true;
  }
  try {
    await prisma.processedWebhook.create({ data: { id } });
    return true;
  } catch {
    return false;
  }
}

export async function getDodoIds(userId: string): Promise<{
  dodoCustomerId: string | null;
  dodoSubscriptionId: string | null;
}> {
  if ((await storeMode()) === "memory") {
    const stored = memorySubs.find((item) => item.userId === userId);
    return {
      dodoCustomerId: stored?.dodoCustomerId ?? null,
      dodoSubscriptionId: stored?.dodoSubscriptionId ?? null,
    };
  }
  const row = await prisma.subscription.findUnique({ where: { userId } });
  return {
    dodoCustomerId: row?.dodoCustomerId ?? null,
    dodoSubscriptionId: row?.dodoSubscriptionId ?? null,
  };
}

export async function findUserIdByDodo(input: {
  customerId?: string | null;
  subscriptionId?: string | null;
}): Promise<string | null> {
  if ((await storeMode()) === "memory") {
    const match = memorySubs.find(
      (item) =>
        (input.subscriptionId && item.dodoSubscriptionId === input.subscriptionId) ||
        (input.customerId && item.dodoCustomerId === input.customerId),
    );
    return match?.userId ?? null;
  }
  const row = await prisma.subscription.findFirst({
    where: {
      OR: [
        ...(input.subscriptionId ? [{ dodoSubscriptionId: input.subscriptionId }] : []),
        ...(input.customerId ? [{ dodoCustomerId: input.customerId }] : []),
      ],
    },
  });
  return row?.userId ?? null;
}

function asPlan(row: {
  id: string;
  userId: string;
  date: Date;
  goal: MealPlanRecord["goal"];
  diet: string | null;
  targets: Prisma.JsonValue;
  meals: Prisma.JsonValue;
  tips: Prisma.JsonValue;
  scoringMode: string;
  createdAt: Date;
  updatedAt: Date;
}): MealPlanRecord {
  return mealPlanSchema.parse({
    id: row.id,
    userId: row.userId,
    date: row.date.toISOString().slice(0, 10),
    goal: row.goal,
    diet: row.diet,
    targets: row.targets,
    meals: row.meals,
    tips: row.tips,
    scoringMode: row.scoringMode === "vision" ? "vision" : "deterministic",
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
}

export async function getMealPlan(
  userId: string,
  date: string,
): Promise<MealPlanRecord | null> {
  if ((await storeMode()) === "memory") {
    return memoryPlans.find((plan) => plan.userId === userId && plan.date === date) ?? null;
  }
  const row = await prisma.mealPlan.findUnique({
    where: { userId_date: { userId, date: new Date(`${date}T00:00:00.000Z`) } },
  });
  return row ? asPlan(row) : null;
}

export async function saveMealPlan(
  plan: Omit<MealPlanRecord, "id" | "createdAt" | "updatedAt"> & { id?: string },
): Promise<MealPlanRecord> {
  const now = new Date().toISOString();
  if ((await storeMode()) === "memory") {
    const existing = memoryPlans.findIndex(
      (item) => item.userId === plan.userId && item.date === plan.date,
    );
    const stored: MealPlanRecord = {
      ...plan,
      id: existing >= 0 ? memoryPlans[existing]!.id : (plan.id ?? newId("plan")),
      createdAt: existing >= 0 ? memoryPlans[existing]!.createdAt : now,
      updatedAt: now,
    };
    if (existing >= 0) {
      memoryPlans[existing] = stored;
    } else {
      memoryPlans.push(stored);
    }
    return stored;
  }

  const row = await prisma.mealPlan.upsert({
    where: {
      userId_date: {
        userId: plan.userId,
        date: new Date(`${plan.date}T00:00:00.000Z`),
      },
    },
    update: {
      goal: plan.goal,
      diet: plan.diet,
      targets: plan.targets as Prisma.InputJsonValue,
      meals: plan.meals as Prisma.InputJsonValue,
      tips: plan.tips as Prisma.InputJsonValue,
      scoringMode: plan.scoringMode,
    },
    create: {
      userId: plan.userId,
      date: new Date(`${plan.date}T00:00:00.000Z`),
      goal: plan.goal,
      diet: plan.diet,
      targets: plan.targets as Prisma.InputJsonValue,
      meals: plan.meals as Prisma.InputJsonValue,
      tips: plan.tips as Prisma.InputJsonValue,
      scoringMode: plan.scoringMode,
    },
  });
  return asPlan(row);
}

function normalizeStatus(
  status: string,
  trialEndsAt: Date | null,
  currentPeriodEnd: Date | null,
): SubscriptionStatus {
  const now = Date.now();
  if (status === "trial" && trialEndsAt && trialEndsAt.getTime() < now) {
    return currentPeriodEnd && currentPeriodEnd.getTime() > now ? "active" : "expired";
  }
  if (status === "active" && currentPeriodEnd && currentPeriodEnd.getTime() < now) {
    return "expired";
  }
  if (status === "trial" || status === "active" || status === "expired") {
    return status;
  }
  return "none";
}

export async function getSubscription(userId: string): Promise<SubscriptionRecord> {
  if ((await storeMode()) === "memory") {
    const stored = memorySubs.find((item) => item.userId === userId);
    if (!stored) {
      return {
        plan: null,
        status: "none",
        trialEndsAt: null,
        currentPeriodEnd: null,
      };
    }
    return subscriptionSchema.parse({
      ...stored,
      status: normalizeStatus(
        stored.status,
        stored.trialEndsAt ? new Date(stored.trialEndsAt) : null,
        stored.currentPeriodEnd ? new Date(stored.currentPeriodEnd) : null,
      ),
    });
  }

  const row = await prisma.subscription.findUnique({ where: { userId } });
  if (!row) {
    return {
      plan: null,
      status: "none",
      trialEndsAt: null,
      currentPeriodEnd: null,
    };
  }
  return {
    plan: row.plan === "plus" || row.plan === "pro" || row.plan === "premium" ? row.plan : null,
    status: normalizeStatus(row.status, row.trialEndsAt, row.currentPeriodEnd),
    trialEndsAt: row.trialEndsAt?.toISOString() ?? null,
    currentPeriodEnd: row.currentPeriodEnd?.toISOString() ?? null,
  };
}

export async function saveSubscription(
  userId: string,
  input: {
    plan: PlanId;
    status: SubscriptionStatus;
    trialEndsAt: string | null;
    currentPeriodEnd: string | null;
    dodoCustomerId?: string | null;
    dodoSubscriptionId?: string | null;
  },
): Promise<SubscriptionRecord> {
  if ((await storeMode()) === "memory") {
    const previous = memorySubs.find((item) => item.userId === userId);
    const stored: StoredSubscription = {
      userId,
      ...input,
      dodoCustomerId: input.dodoCustomerId ?? previous?.dodoCustomerId ?? null,
      dodoSubscriptionId: input.dodoSubscriptionId ?? previous?.dodoSubscriptionId ?? null,
    };
    const index = memorySubs.findIndex((item) => item.userId === userId);
    if (index >= 0) {
      memorySubs[index] = stored;
    } else {
      memorySubs.push(stored);
    }
    return input;
  }

  const row = await prisma.subscription.upsert({
    where: { userId },
    update: {
      plan: input.plan,
      status: input.status,
      trialEndsAt: input.trialEndsAt ? new Date(input.trialEndsAt) : null,
      currentPeriodEnd: input.currentPeriodEnd ? new Date(input.currentPeriodEnd) : null,
      ...(input.dodoCustomerId !== undefined ? { dodoCustomerId: input.dodoCustomerId } : {}),
      ...(input.dodoSubscriptionId !== undefined
        ? { dodoSubscriptionId: input.dodoSubscriptionId }
        : {}),
    },
    create: {
      userId,
      plan: input.plan,
      status: input.status,
      trialEndsAt: input.trialEndsAt ? new Date(input.trialEndsAt) : null,
      currentPeriodEnd: input.currentPeriodEnd ? new Date(input.currentPeriodEnd) : null,
      dodoCustomerId: input.dodoCustomerId ?? null,
      dodoSubscriptionId: input.dodoSubscriptionId ?? null,
    },
  });
  return {
    plan: input.plan,
    status: normalizeStatus(row.status, row.trialEndsAt, row.currentPeriodEnd),
    trialEndsAt: row.trialEndsAt?.toISOString() ?? null,
    currentPeriodEnd: row.currentPeriodEnd?.toISOString() ?? null,
  };
}
