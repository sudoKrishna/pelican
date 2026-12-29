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
import { dodoProvider, paymentProvider } from "./payments.js";
import { getDodoIds } from "./billing-store.js";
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

function billingBaseUrl(): string {
  return (process.env.API_URL ?? "http://localhost:4000").replace(/\/$/, "");
}

export async function createCheckout(user: StoredUser, plan: PlanId) {
  const provider = paymentProvider();
  if (!provider.createCheckout) {
    const started = await startTrial(user, plan);
    return {
      checkout_url: null,
      mocked: true,
      ...started,
    };
  }
  const checkout = await provider.createCheckout({
    customer: {
      userId: user.id,
      email: user.email,
      name: user.displayName,
    },
    plan,
    returnUrl: `${billingBaseUrl()}/api/v1/billing/return`,
    cancelUrl: `${billingBaseUrl()}/api/v1/billing/return?status=cancelled`,
  });
  return {
    checkout_url: checkout.checkoutUrl,
    session_id: checkout.sessionId,
    mocked: false,
  };
}

export async function createPortal(user: StoredUser) {
  const provider = dodoProvider();
  if (!provider) {
    return { url: null, mocked: true };
  }
  const ids = await getDodoIds(user.id);
  const customerId =
    ids.dodoCustomerId ?? (await provider.findCustomerIdByEmail(user.email));
  if (!customerId) {
    return { url: null, mocked: false };
  }
  const portal = await provider.createPortal({
    customerId,
    returnUrl: `${billingBaseUrl()}/api/v1/billing/return`,
  });
  return { url: portal.url, mocked: false };
}

export async function startTrial(user: StoredUser, plan: PlanId) {
  if (dodoProvider()) {
    throw Object.assign(new Error("Use checkout"), { status: 409 });
  }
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
