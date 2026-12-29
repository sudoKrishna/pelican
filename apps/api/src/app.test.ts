import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { resetLooksMemory } from "./looks-data.js";
import { resetBillingMemory } from "./billing-store.js";
import { app } from "./app.js";

process.env.PELICAN_STORE = "memory";
delete process.env.DEEPSEEK_API_KEY;
delete process.env.OPENAI_API_KEY;
delete process.env.XAI_API_KEY;

type Json = Record<string, unknown>;

async function request(
  path: string,
  init: RequestInit & { userId?: string; token?: string } = {},
) {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  if (init.userId) {
    headers.set("X-User-Id", init.userId);
  }
  if (init.token) {
    headers.set("Authorization", `Bearer ${init.token}`);
  }
  const response = await app.request(path, { ...init, headers });
  const body = (await response.json()) as Json;
  return { response, body };
}

async function signIn(email = "glow@pelican.test") {
  const { body } = await request("/api/v1/auth/session", {
    method: "POST",
    body: JSON.stringify({ email, displayName: "Glow" }),
  });
  return body as { userId: string; token: string };
}

async function startPro(token: string) {
  await request("/api/v1/billing/start-trial", {
    method: "POST",
    token,
    body: JSON.stringify({ plan: "pro" }),
  });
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

describe("legacy routes", () => {
  it("keeps health, dashboard, and coach working", async () => {
    const health = await request("/health");
    assert.equal(health.response.status, 200);
    assert.equal(health.body.status, "ok");

    const dashboard = await request("/dashboard");
    assert.equal(dashboard.response.status, 200);
    assert.ok(Array.isArray(dashboard.body.milestones));

    const coach = await request("/coach", {
      method: "POST",
      body: JSON.stringify({
        message: "How do I debloat?",
        plan: { dailyCalories: 1800, proteinGrams: 130 },
        scan: {
          overall: 7.1,
          potential: 8.2,
          faceShape: "oval",
          bottleneckTitle: "Reduce morning puffiness",
          bottleneckDetail: "Hit 3.0L water.",
        },
      }),
    });
    assert.equal(coach.response.status, 200);
    assert.equal(typeof coach.body.reply, "string");
  });
});

describe("looksmaxxing api", () => {
  beforeEach(() => {
    resetLooksMemory();
    resetBillingMemory();
  });

  it("creates a session and rejects anonymous profile reads", async () => {
    const session = await request("/api/v1/auth/session", {
      method: "POST",
      body: JSON.stringify({ email: "new@pelican.test" }),
    });
    assert.equal(session.response.status, 200);
    assert.equal(typeof session.body.userId, "string");
    assert.equal(typeof session.body.token, "string");

    const denied = await request("/api/v1/profile");
    assert.equal(denied.response.status, 401);
  });

  it("saves onboarding, computes macros, and seeds a protocol", async () => {
    const session = await signIn();
    const saved = await request("/api/v1/profile/onboarding", {
      method: "PUT",
      userId: session.userId,
      body: JSON.stringify(onboarding),
    });
    assert.equal(saved.response.status, 200);
    assert.equal(saved.body.bmr !== null, true);
    assert.equal(saved.body.tdee !== null, true);
    assert.deepEqual(saved.body.focusAreas, [
      "jawline",
      "leanness_debloat",
      "skin",
    ]);
    assert.equal(saved.body.skinConcern, "dark_circles");
    assert.ok(saved.body.onboardingCompletedAt);

    const protocol = await request("/api/v1/protocol", {
      userId: session.userId,
    });
    assert.equal(protocol.response.status, 200);
    const items = protocol.body.items as Array<{ title: string; drillId: string | null }>;
    assert.ok(items.length >= 8);
    assert.ok(items.some((item) => item.drillId === "chin-tucks"));
  });

  it("creates deterministic scans and returns trend deltas", async () => {
    const session = await signIn("scan@pelican.test");
    await request("/api/v1/profile/onboarding", {
      method: "PUT",
      token: session.token,
      body: JSON.stringify(onboarding),
    });
    await startPro(session.token);

    const first = await request("/api/v1/scans", {
      method: "POST",
      token: session.token,
      body: JSON.stringify({
        frontPhotoUrl: "https://example.com/front.jpg",
        sidePhotoUrl: "https://example.com/side.jpg",
        source: "guided",
      }),
    });
    assert.equal(first.response.status, 201);
    assert.equal(typeof first.body.overallScore, "number");
    assert.equal(typeof first.body.jawline, "number");
    assert.ok(first.body.metricNotes);

    const second = await request("/api/v1/scans", {
      method: "POST",
      token: session.token,
      body: JSON.stringify({ source: "camera" }),
    });
    assert.equal(second.response.status, 201);

    const timeline = await request("/api/v1/scans", { token: session.token });
    const scans = timeline.body.scans as unknown[];
    assert.equal(scans.length, 2);
    assert.ok(timeline.body.trend);

    const one = await request(`/api/v1/scans/${String(first.body.id)}`, {
      token: session.token,
    });
    assert.equal(one.response.status, 200);
    assert.equal(one.body.id, first.body.id);
  });

  it("toggles protocol items, completes drills, and reports streaks", async () => {
    const session = await signIn("protocol@pelican.test");
    await request("/api/v1/profile/onboarding", {
      method: "PUT",
      userId: session.userId,
      body: JSON.stringify(onboarding),
    });

    const protocol = await request("/api/v1/protocol?pillar=jaw&timeOfDay=night", {
      userId: session.userId,
    });
    const items = protocol.body.items as Array<{ id: string }>;
    assert.ok(items.length >= 1);
    const itemId = items[0]?.id;
    assert.ok(itemId);

    const toggled = await request(`/api/v1/protocol/${itemId}/toggle`, {
      method: "PATCH",
      userId: session.userId,
      body: JSON.stringify({}),
    });
    assert.equal(toggled.response.status, 200);
    assert.equal((toggled.body.item as Json).completed, true);

    const drill = await request("/api/v1/drills/complete", {
      method: "POST",
      userId: session.userId,
      body: JSON.stringify({ drillId: "lymphatic", durationSeconds: 120 }),
    });
    assert.equal(drill.response.status, 200);
    assert.equal((drill.body.protocolItem as Json).completed, true);

    const custom = await request("/api/v1/protocol", {
      method: "POST",
      userId: session.userId,
      body: JSON.stringify({
        title: "Nasal breathing",
        timeOfDay: "night",
        pillar: "jaw_neck",
      }),
    });
    assert.equal(custom.response.status, 201);
  });

  it("logs hydration and meals with bloat scoring", async () => {
    const session = await signIn("meals@pelican.test");
    await request("/api/v1/profile/onboarding", {
      method: "PUT",
      userId: session.userId,
      body: JSON.stringify(onboarding),
    });

    const water = await request("/api/v1/debloat/hydration", {
      method: "POST",
      userId: session.userId,
      body: JSON.stringify({ liters: 1.5 }),
    });
    assert.equal(water.response.status, 200);
    assert.equal(water.body.hydrationLiters, 1.5);

    const meal = await request("/api/v1/meals", {
      method: "POST",
      userId: session.userId,
      body: JSON.stringify({
        name: "Ramen",
        calories: 780,
        proteinGrams: 28,
        carbGrams: 90,
        fatGrams: 24,
        sodiumMg: 2200,
      }),
    });
    assert.equal(meal.response.status, 201);
    assert.equal((meal.body.meal as Json).bloatRisk, "high");

    const today = await request("/api/v1/debloat/today", { userId: session.userId });
    assert.equal(today.body.sodiumMg, 2200);
    assert.equal(today.body.status, "Sodium high");

    const meals = await request("/api/v1/meals", { userId: session.userId });
    assert.equal((meals.body.meals as unknown[]).length, 1);
  });

  it("returns a today dashboard and personalized coach history", async () => {
    const session = await signIn("coach@pelican.test");
    await request("/api/v1/profile/onboarding", {
      method: "PUT",
      userId: session.userId,
      body: JSON.stringify(onboarding),
    });
    await startPro(session.token);
    await request("/api/v1/scans", {
      method: "POST",
      userId: session.userId,
      body: JSON.stringify({ source: "guided" }),
    });

    const today = await request("/api/v1/dashboard/today", {
      userId: session.userId,
    });
    assert.equal(today.response.status, 200);
    assert.ok(today.body.score);
    assert.ok(today.body.protocol);
    assert.ok(today.body.debloat);
    assert.ok(today.body.streak);

    const posted = await request("/api/v1/coach/messages", {
      method: "POST",
      userId: session.userId,
      body: JSON.stringify({ content: "Why am I puffy today?" }),
    });
    assert.equal(posted.response.status, 201);
    assert.equal(typeof posted.body.reply, "string");
    assert.match(String(posted.body.reply), /water|sodium|Puffiness/i);

    const history = await request("/api/v1/coach/messages", {
      userId: session.userId,
    });
    assert.equal((history.body.messages as unknown[]).length, 2);
  });

  it("patches profile fields without dropping computed targets", async () => {
    const session = await signIn("patch@pelican.test");
    await request("/api/v1/profile/onboarding", {
      method: "PUT",
      userId: session.userId,
      body: JSON.stringify(onboarding),
    });
    const patched = await request("/api/v1/profile", {
      method: "PATCH",
      userId: session.userId,
      body: JSON.stringify({ displayName: "Updated", weightKg: 61 }),
    });
    assert.equal(patched.response.status, 200);
    assert.equal(patched.body.displayName, "Updated");
    assert.equal(patched.body.weightKg, 61);
    assert.equal(typeof patched.body.dailyCalories, "number");
  });
});
