import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { resetLooksMemory } from "./looks-data.js";
import { resetBillingMemory } from "./billing-store.js";
import { app } from "./app.js";

process.env.PELICAN_STORE = "memory";

type Json = Record<string, unknown>;

async function request(
  path: string,
  init: RequestInit & { token?: string } = {},
) {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  if (init.token) {
    headers.set("Authorization", `Bearer ${init.token}`);
  }
  const response = await app.request(path, { ...init, headers });
  const body = (await response.json()) as Json;
  return { response, body };
}

async function signIn(email: string) {
  const { body } = await request("/api/v1/auth/session", {
    method: "POST",
    body: JSON.stringify({ email, displayName: "Glow" }),
  });
  return body as { userId: string; token: string };
}

const onboarding = {
  displayName: "Glow",
  sex: "female",
  age: 27,
  heightCm: 168,
  weightKg: 62,
  targetWeightKg: 58,
  workoutFrequency: "3-5",
  goal: "lose",
  focusAreas: ["jawline", "leanness", "skin"],
  skinType: "combination",
  skinConcern: "dark-circles",
  sleepBand: "6-7",
  waterBand: "1.5-2.5",
};

describe("billing and meal plans", () => {
  beforeEach(() => {
    resetLooksMemory();
    resetBillingMemory();
  });

  it("lists plans and starts a mocked trial", async () => {
    const session = await signIn("billing@pelican.test");
    const plans = await request("/api/v1/billing/plans", { token: session.token });
    assert.equal(plans.response.status, 200);
    assert.equal((plans.body.trial as Json).priceInr, 4);
    const catalog = plans.body.plans as Array<{ id: string; priceInr: number; badge: string | null }>;
    assert.equal(catalog.find((plan) => plan.id === "pro")?.priceInr, 150);
    assert.equal(catalog.find((plan) => plan.id === "pro")?.badge, "Most popular");

    const started = await request("/api/v1/billing/start-trial", {
      method: "POST",
      token: session.token,
      body: JSON.stringify({ plan: "pro" }),
    });
    assert.equal(started.response.status, 200);
    assert.equal((started.body.subscription as Json).status, "trial");
    assert.equal((started.body.payment as Json).mocked, true);

    const me = await request("/api/v1/billing/me", { token: session.token });
    assert.equal((me.body.subscription as Json).plan, "pro");
  });

  it("gates coach until a trial starts, then allows it", async () => {
    const session = await signIn("gate@pelican.test");
    await request("/api/v1/profile/onboarding", {
      method: "PUT",
      token: session.token,
      body: JSON.stringify(onboarding),
    });

    const locked = await request("/api/v1/coach/messages", {
      method: "POST",
      token: session.token,
      body: JSON.stringify({ content: "Why am I puffy today?" }),
    });
    assert.equal(locked.response.status, 402);

    await request("/api/v1/billing/start-trial", {
      method: "POST",
      token: session.token,
      body: JSON.stringify({ plan: "pro" }),
    });
    const open = await request("/api/v1/coach/messages", {
      method: "POST",
      token: session.token,
      body: JSON.stringify({ content: "Why am I puffy today?" }),
    });
    assert.equal(open.response.status, 201);
  });

  it("generates a deterministic meal plan and swaps a meal on Pro", async () => {
    const session = await signIn("plan@pelican.test");
    await request("/api/v1/profile/onboarding", {
      method: "PUT",
      token: session.token,
      body: JSON.stringify(onboarding),
    });
    await request("/api/v1/billing/start-trial", {
      method: "POST",
      token: session.token,
      body: JSON.stringify({ plan: "pro" }),
    });

    const generated = await request("/api/v1/meal-plan/generate", {
      method: "POST",
      token: session.token,
      body: JSON.stringify({ diet: "vegetarian" }),
    });
    assert.equal(generated.response.status, 200);
    assert.ok(Array.isArray(generated.body.meals));
    assert.equal((generated.body.meals as unknown[]).length >= 4, true);

    const today = await request("/api/v1/meal-plan/today", { token: session.token });
    assert.equal(today.response.status, 200);
    assert.equal(today.body.id, generated.body.id);

    const swapped = await request("/api/v1/meal-plan/swap", {
      method: "POST",
      token: session.token,
      body: JSON.stringify({ slot: "lunch" }),
    });
    assert.equal(swapped.response.status, 200);
    assert.ok(Array.isArray(swapped.body.meals));
  });

  it("blocks meal-plan swaps on Plus", async () => {
    const session = await signIn("plus@pelican.test");
    await request("/api/v1/profile/onboarding", {
      method: "PUT",
      token: session.token,
      body: JSON.stringify(onboarding),
    });
    await request("/api/v1/billing/start-trial", {
      method: "POST",
      token: session.token,
      body: JSON.stringify({ plan: "plus" }),
    });
    const generated = await request("/api/v1/meal-plan/generate", {
      method: "POST",
      token: session.token,
      body: JSON.stringify({}),
    });
    assert.equal(generated.response.status, 200);
    const swapped = await request("/api/v1/meal-plan/swap", {
      method: "POST",
      token: session.token,
      body: JSON.stringify({ slot: "dinner" }),
    });
    assert.equal(swapped.response.status, 402);
  });
});
