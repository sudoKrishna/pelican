import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { Webhook } from "standardwebhooks";
import { resetLooksMemory } from "./looks-data.js";
import { resetBillingMemory } from "./billing-store.js";
import { app } from "./app.js";

process.env.PELICAN_STORE = "memory";

const SECRET = "whsec_dGVzdF9kb2RvX3dlYmhvb2tfc2VjcmV0XzEyMzQ1Ng==";

type Json = Record<string, unknown>;

async function request(
  path: string,
  init: RequestInit & { token?: string } = {},
) {
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  if (init.token) {
    headers.set("Authorization", `Bearer ${init.token}`);
  }
  const response = await app.request(path, { ...init, headers });
  const contentType = response.headers.get("content-type") ?? "";
  const body = contentType.includes("application/json")
    ? ((await response.json()) as Json)
    : {};
  return { response, body };
}

async function signIn(email: string) {
  const { body } = await request("/api/v1/auth/session", {
    method: "POST",
    body: JSON.stringify({ email, displayName: "Glow" }),
  });
  return body as { userId: string; token: string };
}

function signedWebhook(payload: unknown, id = "msg_1") {
  const raw = JSON.stringify(payload);
  const timestamp = new Date();
  const webhook = new Webhook(SECRET);
  const signature = webhook.sign(id, timestamp, raw);
  return {
    raw,
    headers: {
      "webhook-id": id,
      "webhook-timestamp": String(Math.floor(timestamp.getTime() / 1000)),
      "webhook-signature": signature,
    },
  };
}

describe("dodo webhooks", () => {
  beforeEach(() => {
    resetLooksMemory();
    resetBillingMemory();
    process.env.DODO_PAYMENTS_WEBHOOK_SECRET = SECRET;
    process.env.DODO_PRODUCT_PRO = "pdt_pro";
  });

  afterEach(() => {
    delete process.env.DODO_PAYMENTS_WEBHOOK_SECRET;
    delete process.env.DODO_PRODUCT_PRO;
  });

  it("rejects an invalid signature", async () => {
    const response = await app.request("/api/v1/billing/webhook", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "webhook-id": "msg_bad",
        "webhook-timestamp": String(Math.floor(Date.now() / 1000)),
        "webhook-signature": "v1,not-a-real-signature",
      },
      body: JSON.stringify({ type: "subscription.active", data: {} }),
    });
    assert.equal(response.status, 400);
  });

  it("activates a trial subscription and ignores a duplicate webhook id", async () => {
    const session = await signIn("dodo@pelican.test");
    const nextBilling = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
    const event = signedWebhook({
      type: "subscription.active",
      data: {
        payload_type: "Subscription",
        subscription_id: "sub_123",
        product_id: "pdt_pro",
        trial_period_days: 3,
        next_billing_date: nextBilling,
        customer: {
          customer_id: "cus_123",
          email: "dodo@pelican.test",
        },
        metadata: { userId: session.userId, plan: "pro" },
      },
    });

    const first = await app.request("/api/v1/billing/webhook", {
      method: "POST",
      headers: event.headers,
      body: event.raw,
    });
    assert.equal(first.status, 200);

    const me = await request("/api/v1/billing/me", { token: session.token });
    assert.equal((me.body.subscription as Json).plan, "pro");
    assert.equal((me.body.subscription as Json).status, "trial");

    const duplicate = await app.request("/api/v1/billing/webhook", {
      method: "POST",
      headers: event.headers,
      body: event.raw,
    });
    const duplicateBody = (await duplicate.json()) as Json;
    assert.equal(duplicate.status, 200);
    assert.equal(duplicateBody.duplicate, true);
  });

  it("marks the subscription expired on cancel, hold, and failed payment", async () => {
    const session = await signIn("dodo-expire@pelican.test");
    const base = {
      subscription_id: "sub_456",
      product_id: "pdt_pro",
      trial_period_days: 0,
      next_billing_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      customer: { customer_id: "cus_456", email: "dodo-expire@pelican.test" },
      metadata: { userId: session.userId, plan: "pro" },
    };

    const active = signedWebhook({ type: "subscription.active", data: base }, "msg_active");
    await app.request("/api/v1/billing/webhook", {
      method: "POST",
      headers: active.headers,
      body: active.raw,
    });

    const renewed = signedWebhook({ type: "subscription.renewed", data: base }, "msg_renew");
    await app.request("/api/v1/billing/webhook", {
      method: "POST",
      headers: renewed.headers,
      body: renewed.raw,
    });
    let me = await request("/api/v1/billing/me", { token: session.token });
    assert.equal((me.body.subscription as Json).status, "active");

    const hold = signedWebhook({ type: "subscription.on_hold", data: base }, "msg_hold");
    await app.request("/api/v1/billing/webhook", {
      method: "POST",
      headers: hold.headers,
      body: hold.raw,
    });
    me = await request("/api/v1/billing/me", { token: session.token });
    assert.equal((me.body.subscription as Json).status, "expired");

    const failed = signedWebhook(
      {
        type: "payment.failed",
        data: {
          ...base,
          payment_id: "pay_fail",
        },
      },
      "msg_pay_fail",
    );
    await app.request("/api/v1/billing/webhook", {
      method: "POST",
      headers: failed.headers,
      body: failed.raw,
    });
    me = await request("/api/v1/billing/me", { token: session.token });
    assert.equal((me.body.subscription as Json).status, "expired");

    const cancelled = signedWebhook(
      { type: "subscription.cancelled", data: base },
      "msg_cancel",
    );
    await app.request("/api/v1/billing/webhook", {
      method: "POST",
      headers: cancelled.headers,
      body: cancelled.raw,
    });
    me = await request("/api/v1/billing/me", { token: session.token });
    assert.equal((me.body.subscription as Json).status, "expired");
  });

  it("returns a readable 422 when Dodo checkout cannot start for a plan", async () => {
    process.env.DODO_PAYMENTS_API_KEY = "test_dodo_key";
    delete process.env.DODO_PRODUCT_PLUS;
    try {
      const session = await signIn("dodo-checkout@pelican.test");
      const checkout = await request("/api/v1/billing/checkout", {
        method: "POST",
        token: session.token,
        body: JSON.stringify({ plan: "plus" }),
      });
      assert.equal(checkout.response.status, 422);
      assert.equal(
        checkout.body.error,
        "Checkout is not configured for Plus. Add the Dodo product id and try again.",
      );
    } finally {
      delete process.env.DODO_PAYMENTS_API_KEY;
    }
  });
});
