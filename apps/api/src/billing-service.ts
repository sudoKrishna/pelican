import {
  PLAN_CATALOG,
  TRIAL_CONFIG,
  entitlementsFor,
  hasFeature,
  withinLimit,
  type FeatureKey,
  type PlanId,
  type SubscriptionRecord,
} from "@pelican/shared";
import { getSubscription, saveSubscription } from "./billing-store.js";
import { paymentProvider } from "./payments.js";
import type { StoredUser } from "./looks-data.js";

export function listBillingPlans() {
  return {
    trial: TRIAL_CONFIG,
    plans: PLAN_CATALOG.map((plan) => ({
      id: plan.id,
      name: plan.name,
      priceInr: plan.priceInr,
      period: plan.period,
      highlight: plan.highlight,
      badge: plan.badge,
      summary: plan.summary,
      features: plan.features,
    })),
  };
}

export async function getBillingMe(user: StoredUser) {
  const subscription = await getSubscription(user.id);
  return {
    subscription,
    entitlements: entitlementsFor(subscription.plan, subscription.status),
  };
}

export async function startTrial(user: StoredUser, plan: PlanId) {
  const payment = await paymentProvider().startTrial({ userId: user.id, plan });
  const trialEnds = new Date();
  trialEnds.setUTCDate(trialEnds.getUTCDate() + TRIAL_CONFIG.days);
  const periodEnd = new Date(trialEnds);
  periodEnd.setUTCMonth(periodEnd.getUTCMonth() + 1);
  const subscription = await saveSubscription(user.id, {
    plan,
    status: "trial",
    trialEndsAt: trialEnds.toISOString(),
    currentPeriodEnd: periodEnd.toISOString(),
  });
  return {
    subscription,
    entitlements: entitlementsFor(subscription.plan, subscription.status),
    payment,
  };
}

export class EntitlementError extends Error {
  status = 402;
  constructor(message: string) {
    super(message);
  }
}

export async function requireFeature(
  user: StoredUser,
  feature: FeatureKey,
  usage?: { used: number; limitKey: "faceScansPerMonth" | "snapMealsPerDay" },
): Promise<SubscriptionRecord> {
  const subscription = await getSubscription(user.id);
  const snapshot = entitlementsFor(subscription.plan, subscription.status);
  if (!hasFeature(snapshot, feature)) {
    throw new EntitlementError("Upgrade required");
  }
  if (usage && !withinLimit(usage.used, snapshot.limits[usage.limitKey])) {
    throw new EntitlementError("Plan limit reached");
  }
  return subscription;
}

export async function hasPriorityAi(user: StoredUser): Promise<boolean> {
  const subscription = await getSubscription(user.id);
  return hasFeature(entitlementsFor(subscription.plan, subscription.status), "priorityAi");
}
