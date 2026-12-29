import { Webhook } from "standardwebhooks";
import type { PlanId, SubscriptionStatus } from "@pelican/shared";
import {
  claimWebhookId,
  findUserIdByDodo,
  getSubscription,
  saveSubscription,
} from "./billing-store.js";
import { findUserByEmail, findUserById } from "./looks-data.js";
import { dodoProductId, dodoWebhookSecret } from "./payments.js";

type Json = Record<string, unknown>;

function asRecord(value: unknown): Json | null {
  return value && typeof value === "object" ? (value as Json) : null;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function planFromProduct(productId: string | null): PlanId | null {
  if (!productId) {
    return null;
  }
  if (productId === dodoProductId("plus")) return "plus";
  if (productId === dodoProductId("pro")) return "pro";
  if (productId === dodoProductId("premium")) return "premium";
  return null;
}

function planFromMetadata(metadata: Json | null): PlanId | null {
  const plan = asString(metadata?.plan);
  return plan === "plus" || plan === "pro" || plan === "premium" ? plan : null;
}

export function verifyDodoWebhook(
  rawBody: string,
  headers: Record<string, string>,
): Json {
  const secret = dodoWebhookSecret();
  if (!secret) {
    throw new Error("Webhook secret is not configured");
  }
  const webhook = new Webhook(secret);
  webhook.verify(rawBody, {
    "webhook-id": headers["webhook-id"] ?? "",
    "webhook-signature": headers["webhook-signature"] ?? "",
    "webhook-timestamp": headers["webhook-timestamp"] ?? "",
  });
  return JSON.parse(rawBody) as Json;
}

async function resolveUserId(data: Json): Promise<string | null> {
  const metadata = asRecord(data.metadata);
  const metadataUserId = asString(metadata?.userId);
  if (metadataUserId && (await findUserById(metadataUserId))) {
    return metadataUserId;
  }
  const customer = asRecord(data.customer);
  const byDodo = await findUserIdByDodo({
    customerId: asString(customer?.customer_id) ?? asString(data.customer_id),
    subscriptionId: asString(data.subscription_id),
  });
  if (byDodo) {
    return byDodo;
  }
  const email = asString(customer?.email);
  if (email) {
    const user = await findUserByEmail(email.toLowerCase());
    return user?.id ?? null;
  }
  return null;
}

function trialStatus(data: Json): SubscriptionStatus {
  const trialDays = typeof data.trial_period_days === "number" ? data.trial_period_days : 0;
  const next = asString(data.next_billing_date);
  if (trialDays > 0 && next && new Date(next).getTime() > Date.now()) {
    return "trial";
  }
  return "active";
}

async function applySubscriptionEvent(
  type: string,
  data: Json,
): Promise<void> {
  const userId = await resolveUserId(data);
  if (!userId) {
    return;
  }
  const current = await getSubscription(userId);
  const plan =
    planFromProduct(asString(data.product_id)) ??
    planFromMetadata(asRecord(data.metadata)) ??
    current.plan;
  if (!plan) {
    return;
  }

  const customer = asRecord(data.customer);
  const nextBilling = asString(data.next_billing_date);
  const trialEnds =
    trialStatus(data) === "trial" ? nextBilling : current.trialEndsAt;

  let status: SubscriptionStatus = current.status === "none" ? "expired" : current.status;
  if (type === "subscription.active" || type === "subscription.renewed") {
    status = type === "subscription.renewed" ? "active" : trialStatus(data);
  } else if (
    type === "subscription.on_hold" ||
    type === "subscription.cancelled" ||
    type === "subscription.expired" ||
    type === "subscription.failed"
  ) {
    status = "expired";
  }

  await saveSubscription(userId, {
    plan,
    status,
    trialEndsAt: status === "trial" ? trialEnds : current.trialEndsAt,
    currentPeriodEnd: nextBilling ?? current.currentPeriodEnd,
    dodoCustomerId: asString(customer?.customer_id),
    dodoSubscriptionId: asString(data.subscription_id),
  });
}

async function applyPaymentEvent(type: string, data: Json): Promise<void> {
  const userId = await resolveUserId(data);
  if (!userId) {
    return;
  }
  const current = await getSubscription(userId);
  const plan =
    planFromMetadata(asRecord(data.metadata)) ??
    current.plan;
  if (!plan) {
    return;
  }
  const customer = asRecord(data.customer);
  if (type === "payment.succeeded") {
    const status: SubscriptionStatus =
      current.status === "trial" ? "trial" : "active";
    await saveSubscription(userId, {
      plan,
      status: current.status === "none" ? "trial" : status,
      trialEndsAt: current.trialEndsAt,
      currentPeriodEnd: current.currentPeriodEnd,
      dodoCustomerId: asString(customer?.customer_id),
      dodoSubscriptionId: asString(data.subscription_id) ?? undefined,
    });
    return;
  }
  if (type === "payment.failed" && current.plan) {
    await saveSubscription(userId, {
      plan: current.plan,
      status: "expired",
      trialEndsAt: current.trialEndsAt,
      currentPeriodEnd: current.currentPeriodEnd,
      dodoCustomerId: asString(customer?.customer_id),
      dodoSubscriptionId: asString(data.subscription_id) ?? undefined,
    });
  }
}

export async function handleDodoWebhook(input: {
  rawBody: string;
  headers: Record<string, string>;
}): Promise<{ ok: true; duplicate?: boolean } | { ok: false; status: number; error: string }> {
  let payload: Json;
  try {
    payload = verifyDodoWebhook(input.rawBody, input.headers);
  } catch {
    return { ok: false, status: 400, error: "Invalid signature" };
  }

  const webhookId = input.headers["webhook-id"];
  if (!webhookId) {
    return { ok: false, status: 400, error: "Missing webhook id" };
  }
  const claimed = await claimWebhookId(webhookId);
  if (!claimed) {
    return { ok: true, duplicate: true };
  }

  const type = asString(payload.type) ?? "";
  const data = asRecord(payload.data) ?? {};
  if (type.startsWith("subscription.")) {
    await applySubscriptionEvent(type, data);
  } else if (type === "payment.succeeded" || type === "payment.failed") {
    await applyPaymentEvent(type, data);
  }
  return { ok: true };
}
