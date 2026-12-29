import { z } from "zod";

export const planIdSchema = z.enum(["plus", "pro", "premium"]);
export type PlanId = z.infer<typeof planIdSchema>;

export const subscriptionStatusSchema = z.enum(["trial", "active", "expired", "none"]);
export type SubscriptionStatus = z.infer<typeof subscriptionStatusSchema>;

export const featureKeySchema = z.enum([
  "protocol",
  "faceScan",
  "snapMeal",
  "mealPlan",
  "mealPlanSwap",
  "goalSwitch",
  "coach",
  "sideProfile",
  "progressTimeline",
  "weeklyReport",
  "priorityAi",
]);
export type FeatureKey = z.infer<typeof featureKeySchema>;

export type PlanLimits = {
  faceScansPerMonth: number | null;
  snapMealsPerDay: number | null;
};

export type PlanConfig = {
  id: PlanId;
  name: string;
  priceInr: number;
  period: "month";
  highlight: boolean;
  badge: string | null;
  summary: string;
  features: string[];
  entitlements: FeatureKey[];
  limits: PlanLimits;
};

export const TRIAL_CONFIG = {
  priceInr: 5,
  days: 3,
  convertsToSelectedPlan: true,
} as const;

export const PLAN_CATALOG: PlanConfig[] = [
  {
    id: "plus",
    name: "Plus",
    priceInr: 50,
    period: "month",
    highlight: false,
    badge: null,
    summary: "Daily protocol, a few scans, and a basic meal plan.",
    features: [
      "Daily protocol",
      "2 face scans a month",
      "Snap-a-meal 3 times a day",
      "Basic meal plan",
    ],
    entitlements: ["protocol", "faceScan", "snapMeal", "mealPlan"],
    limits: { faceScansPerMonth: 2, snapMealsPerDay: 3 },
  },
  {
    id: "pro",
    name: "Pro",
    priceInr: 150,
    period: "month",
    highlight: true,
    badge: "Most popular",
    summary: "Unlimited scans, full AI meal plans, and Looks Coach.",
    features: [
      "Unlimited face scans and side-profile analysis",
      "Unlimited snap-a-meal",
      "Full AI meal plan with swaps and goal switching",
      "Looks Coach chat",
    ],
    entitlements: [
      "protocol",
      "faceScan",
      "snapMeal",
      "mealPlan",
      "mealPlanSwap",
      "goalSwitch",
      "coach",
      "sideProfile",
    ],
    limits: { faceScansPerMonth: null, snapMealsPerDay: null },
  },
  {
    id: "premium",
    name: "Premium",
    priceInr: 500,
    period: "month",
    highlight: false,
    badge: null,
    summary: "Everything in Pro, plus timeline comparisons and weekly reports.",
    features: [
      "Everything in Pro",
      "Progress photo timeline comparisons",
      "Weekly AI report",
      "Priority AI",
      "Early features",
    ],
    entitlements: [
      "protocol",
      "faceScan",
      "snapMeal",
      "mealPlan",
      "mealPlanSwap",
      "goalSwitch",
      "coach",
      "sideProfile",
      "progressTimeline",
      "weeklyReport",
      "priorityAi",
    ],
    limits: { faceScansPerMonth: null, snapMealsPerDay: null },
  },
];

export function planById(id: PlanId): PlanConfig {
  return PLAN_CATALOG.find((plan) => plan.id === id) ?? PLAN_CATALOG[1]!;
}

export const billingPlansResponseSchema = z.object({
  trial: z.object({
    priceInr: z.number(),
    days: z.number(),
    convertsToSelectedPlan: z.boolean(),
  }),
  plans: z.array(
    z.object({
      id: planIdSchema,
      name: z.string(),
      priceInr: z.number(),
      period: z.literal("month"),
      highlight: z.boolean(),
      badge: z.string().nullable(),
      summary: z.string(),
      features: z.array(z.string()),
    }),
  ),
});

export const subscriptionSchema = z.object({
  plan: planIdSchema.nullable(),
  status: subscriptionStatusSchema,
  trialEndsAt: z.string().nullable(),
  currentPeriodEnd: z.string().nullable(),
});
export type SubscriptionRecord = z.infer<typeof subscriptionSchema>;

export const startTrialSchema = z.object({
  plan: planIdSchema,
});
export type StartTrialInput = z.infer<typeof startTrialSchema>;

export type EntitlementSnapshot = {
  plan: PlanId | null;
  status: SubscriptionStatus;
  features: FeatureKey[];
  limits: PlanLimits;
};

export function entitlementsFor(
  plan: PlanId | null,
  status: SubscriptionStatus,
): EntitlementSnapshot {
  if (!plan || status === "expired" || status === "none") {
    return {
      plan: null,
      status: status === "expired" ? "expired" : "none",
      features: [],
      limits: { faceScansPerMonth: 0, snapMealsPerDay: 0 },
    };
  }
  const config = planById(plan);
  return {
    plan,
    status,
    features: config.entitlements,
    limits: config.limits,
  };
}

export function hasFeature(
  snapshot: EntitlementSnapshot,
  feature: FeatureKey,
): boolean {
  return snapshot.features.includes(feature);
}

export function withinLimit(
  used: number,
  limit: number | null,
): boolean {
  return limit == null ? true : used < limit;
}
