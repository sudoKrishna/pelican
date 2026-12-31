import {revokeSession} from "./looks-data.js";
import { Hono } from "hono";
import {
  analyzeMealSchema,
  mealCorrectionSchema,
  mealDescriptionKey,
  authSessionRequestSchema,
  generateMealPlanSchema,
  startTrialSchema,
  swapMealPlanSchema,
  completeDrillSchema,
  createCoachMessageSchema,
  createMealSchema,
  createProtocolItemSchema,
  createScanSchema,
  protocolFromConcernSchema,
  logHydrationSchema,
  normalizeProtocolPillar,
  onboardingProfileSchema,
  patchProfileSchema,
  timeOfDaySchema,
  toggleProtocolSchema,
} from "@pelican/shared";
import {
  addProtocolFromConcern,
  addProtocolItem,
  getScanConcerns,
  analyzeUserMeal,
  completeDrill,
  createOrLoadSession,
  createUserScan,
  getCoachHistory,
  getDebloatToday,
  getMeals,
  getProfile,
  getProtocol,
  getTodayDashboard,
  getUserScan,
  listUserScans,
  logHydration,
  logMeal,
  patchProfile,
  postCoachMessage,
  resolveUser,
  saveOnboarding,
  toggleProtocolItem,
} from "./looks-service.js";
import {
  CheckoutError,
  EntitlementError,
  createCheckout,
  createPortal,
  getBillingMe,
  listBillingPlans,
  requireFeature,
  startTrial,
} from "./billing-service.js";
import { handleDodoWebhook } from "./dodo-webhook.js";
import {
  generateUserMealPlan,
  getTodayMealPlan,
  swapUserMeal,
} from "./meal-plan-service.js";
import { listMeals, listScans } from "./looks-data.js";
import type { StoredUser } from "./looks-data.js";

type AppEnv = {
  Variables: {
    user: StoredUser;
  };
};

export const v1 = new Hono<AppEnv>();

function errorStatus(error: unknown): number {
  if (error && typeof error === "object" && "status" in error) {
    const status = (error as { status?: unknown }).status;
    if (typeof status === "number") {
      return status;
    }
  }
  if (error instanceof EntitlementError) {
    return 402;
  }
  return 500;
}

async function readBody(c: { req: { json: () => Promise<unknown> } }) {
  return c.req.json().catch(() => ({}));
}

v1.post("/auth/session", async (c) => {
  const parsed = authSessionRequestSchema.safeParse(await readBody(c));
  if (!parsed.success) {
    return c.json({ error: "Invalid payload", details: parsed.error.flatten() }, 400);
  }
  return c.json(await createOrLoadSession(parsed.data));
});

v1.use("*", async (c, next) => {
  if (
    c.req.path === "/auth/session" ||
    c.req.path.endsWith("/auth/session") ||
    c.req.path.endsWith("/billing/webhook") ||
    c.req.path.endsWith("/billing/return")
  ) {
    await next();
    return;
  }

  const header = c.req.header("authorization");
  const token = header?.toLowerCase().startsWith("bearer ")
    ? header.slice(7).trim()
    : null;
  const user = await resolveUser({
    token,
    userId: c.req.header("x-user-id") ?? null,
  });
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  c.set("user", user);
  await next();
});

v1.post("/auth/logout",async c=>{
 const user=c.get("user");
 if(c.req.header("authorization")!== "Bearer "+user.sessionToken)return c.json({error:"Unauthorized"},401);
 await revokeSession(user);
 return c.json({ok:true});
});
v1.get("/profile", async (c) => {
  return c.json(await getProfile(c.get("user")));
});

v1.put("/profile/onboarding", async (c) => {
  const parsed = onboardingProfileSchema.safeParse(await readBody(c));
  if (!parsed.success) {
    return c.json({ error: "Invalid payload", details: parsed.error.flatten() }, 400);
  }
  return c.json(await saveOnboarding(c.get("user"), parsed.data));
});

v1.patch("/profile", async (c) => {
  const parsed = patchProfileSchema.safeParse(await readBody(c));
  if (!parsed.success) {
    return c.json({ error: "Invalid payload", details: parsed.error.flatten() }, 400);
  }
  return c.json(await patchProfile(c.get("user"), parsed.data));
});

v1.get("/dashboard/today", async (c) => {
  return c.json(await getTodayDashboard(c.get("user")));
});

v1.get("/scans", async (c) => {
  return c.json(await listUserScans(c.get("user")));
});

v1.post("/scans", async (c) => {
  const parsed = createScanSchema.safeParse(await readBody(c));
  if (!parsed.success) {
    return c.json({ error: "Invalid payload", details: parsed.error.flatten() }, 400);
  }
  if (c.get("user").onboardingCompletedAt) {
    const scans = await listScans(c.get("user").id);
    const month = new Date().toISOString().slice(0, 7);
    const used = scans.filter((scan) => scan.createdAt.startsWith(month)).length;
    await requireFeature(c.get("user"), "faceScan", {
      used,
      limitKey: "faceScansPerMonth",
    });
  }
  if (parsed.data.sidePhotoBase64 || parsed.data.sidePhotoUrl) {
    try {
      await requireFeature(c.get("user"), "sideProfile");
    } catch {
      parsed.data.sidePhotoBase64 = undefined;
      parsed.data.sidePhotoUrl = undefined;
    }
  }
  return c.json(await createUserScan(c.get("user"), parsed.data), 201);
});

v1.get("/scans/:id", async (c) => {
  const scan = await getUserScan(c.get("user"), c.req.param("id"));
  if (!scan) {
    return c.json({ error: "Scan not found" }, 404);
  }
  return c.json(scan);
});

v1.get("/scans/:id/concerns", async (c) => {
  const payload = await getScanConcerns(c.get("user"), c.req.param("id"));
  if (!payload) {
    return c.json({ error: "Scan not found" }, 404);
  }
  return c.json(payload);
});

v1.get("/protocol", async (c) => {
  const pillarRaw = c.req.query("pillar");
  const timeRaw = c.req.query("timeOfDay");
  const pillar = pillarRaw ? normalizeProtocolPillar(pillarRaw) : undefined;
  const timeOfDay = timeRaw ? timeOfDaySchema.safeParse(timeRaw) : undefined;
  if (pillarRaw && !pillar) {
    return c.json({ error: "Invalid pillar" }, 400);
  }
  if (timeRaw && !timeOfDay?.success) {
    return c.json({ error: "Invalid timeOfDay" }, 400);
  }
  return c.json(
    await getProtocol(c.get("user"), {
      date: c.req.query("date") ?? undefined,
      pillar: pillar ?? undefined,
      timeOfDay: timeOfDay?.success ? timeOfDay.data : undefined,
    }),
  );
});

v1.post("/protocol/from-concern", async (c) => {
  const parsed = protocolFromConcernSchema.safeParse(await readBody(c));
  if (!parsed.success) {
    return c.json({ error: "Invalid payload", details: parsed.error.flatten() }, 400);
  }
  const created = await addProtocolFromConcern(c.get("user"), parsed.data);
  if (!created) {
    return c.json({ error: "Concern not found on that scan" }, 404);
  }
  return c.json(created, 201);
});

v1.post("/protocol", async (c) => {
  const parsed = createProtocolItemSchema.safeParse(await readBody(c));
  if (!parsed.success) {
    return c.json({ error: "Invalid payload", details: parsed.error.flatten() }, 400);
  }
  return c.json(await addProtocolItem(c.get("user"), parsed.data), 201);
});

v1.patch("/protocol/:id/toggle", async (c) => {
  const parsed = toggleProtocolSchema.safeParse(await readBody(c));
  if (!parsed.success) {
    return c.json({ error: "Invalid payload", details: parsed.error.flatten() }, 400);
  }
  const result = await toggleProtocolItem(c.get("user"), c.req.param("id"), parsed.data);
  if (!result) {
    return c.json({ error: "Protocol item not found" }, 404);
  }
  return c.json(result);
});

v1.post("/drills/complete", async (c) => {
  const parsed = completeDrillSchema.safeParse(await readBody(c));
  if (!parsed.success) {
    return c.json({ error: "Invalid payload", details: parsed.error.flatten() }, 400);
  }
  return c.json(await completeDrill(c.get("user"), parsed.data));
});

v1.get("/debloat/today", async (c) => {
  return c.json(await getDebloatToday(c.get("user"), c.req.query("date") ?? undefined));
});

v1.post("/debloat/hydration", async (c) => {
  const parsed = logHydrationSchema.safeParse(await readBody(c));
  if (!parsed.success) {
    return c.json({ error: "Invalid payload", details: parsed.error.flatten() }, 400);
  }
  return c.json(await logHydration(c.get("user"), parsed.data));
});

v1.get("/meals", async (c) => {
  return c.json({ meals: await getMeals(c.get("user"), c.req.query("date") ?? undefined) });
});

v1.post("/meals/analyze", async (c) => {
  const parsed = analyzeMealSchema.safeParse(await readBody(c));
  if (!parsed.success) {
    return c.json({ error: "Invalid payload", details: parsed.error.flatten() }, 400);
  }
  const meals = await listMeals(c.get("user").id, new Date().toISOString().slice(0, 10));
  await requireFeature(c.get("user"), "snapMeal", {
    used: meals.length,
    limitKey: "snapMealsPerDay",
  });
  return c.json(await analyzeUserMeal(c.get("user"), parsed.data));
});

v1.post("/meals/corrections", async (c) => {
  const parsed = mealCorrectionSchema.safeParse(await readBody(c));
  if (!parsed.success) {
    return c.json({ error: "Invalid payload", details: parsed.error.flatten() }, 400);
  }
  const { recordMealCorrection } = await import("./meal-corrections.js");
  const saved = await recordMealCorrection({
    userId: c.get("user").id,
    descriptionKey: mealDescriptionKey({ nameHint: parsed.data.description }),
    toFoodId: parsed.data.toFoodId,
  });
  return c.json(saved);
});

v1.post("/meals", async (c) => {
  const parsed = createMealSchema.safeParse(await readBody(c));
  if (!parsed.success) {
    return c.json({ error: "Invalid payload", details: parsed.error.flatten() }, 400);
  }
  return c.json(await logMeal(c.get("user"), parsed.data), 201);
});

v1.get("/coach/messages", async (c) => {
  return c.json({ messages: await getCoachHistory(c.get("user")) });
});

v1.post("/coach/messages", async (c) => {
  const parsed = createCoachMessageSchema.safeParse(await readBody(c));
  if (!parsed.success) {
    return c.json({ error: "Invalid payload", details: parsed.error.flatten() }, 400);
  }
  await requireFeature(c.get("user"), "coach");
  return c.json(await postCoachMessage(c.get("user"), parsed.data.content), 201);
});

v1.get("/billing/plans", async (c) => {
  return c.json(listBillingPlans());
});

v1.get("/billing/me", async (c) => {
  return c.json(await getBillingMe(c.get("user")));
});

v1.post("/billing/start-trial", async (c) => {
  const parsed = startTrialSchema.safeParse(await readBody(c));
  if (!parsed.success) {
    return c.json({ error: "Invalid payload", details: parsed.error.flatten() }, 400);
  }
  return c.json(await startTrial(c.get("user"), parsed.data.plan));
});

v1.post("/billing/checkout", async (c) => {
  const parsed = startTrialSchema.safeParse(await readBody(c));
  if (!parsed.success) {
    return c.json({ error: "Invalid payload", details: parsed.error.flatten() }, 400);
  }
  try {
    return c.json(await createCheckout(c.get("user"), parsed.data.plan));
  } catch (error) {
    if (error instanceof CheckoutError) {
      return c.json({ error: error.message }, 422);
    }
    return c.json({ error: "Checkout unavailable" }, 502);
  }
});

v1.post("/billing/portal", async (c) => {
  try {
    return c.json(await createPortal(c.get("user")));
  } catch {
    return c.json({ error: "Portal unavailable" }, 502);
  }
});

v1.post("/billing/webhook", async (c) => {
  const rawBody = await c.req.text();
  const result = await handleDodoWebhook({
    rawBody,
    headers: {
      "webhook-id": c.req.header("webhook-id") ?? "",
      "webhook-signature": c.req.header("webhook-signature") ?? "",
      "webhook-timestamp": c.req.header("webhook-timestamp") ?? "",
    },
  });
  if (!result.ok) {
    return c.json({ error: result.error }, result.status as 400);
  }
  return c.json({ received: true, duplicate: Boolean(result.duplicate) });
});

v1.get("/billing/return", (c) => {
  const raw = c.req.query("status") ?? "returned";
  const status = raw === "cancelled" ? "cancelled" : "returned";
  return c.html(
    `<!doctype html><html><body style="font-family:sans-serif;padding:24px"><p>Returning to Pelican…</p><script>location.replace("pelican://billing/return?status=${status}")</script><a href="pelican://billing/return?status=${status}">Open Pelican</a></body></html>`,
  );
});

v1.post("/meal-plan/generate", async (c) => {
  const parsed = generateMealPlanSchema.safeParse(await readBody(c));
  if (!parsed.success) {
    return c.json({ error: "Invalid payload", details: parsed.error.flatten() }, 400);
  }
  await requireFeature(c.get("user"), "mealPlan");
  if (parsed.data.goal && parsed.data.goal !== c.get("user").goal) {
    await requireFeature(c.get("user"), "goalSwitch");
  }
  return c.json(await generateUserMealPlan(c.get("user"), parsed.data));
});

v1.get("/meal-plan/today", async (c) => {
  await requireFeature(c.get("user"), "mealPlan");
  return c.json(await getTodayMealPlan(c.get("user"), c.req.query("date") ?? undefined));
});

v1.post("/meal-plan/swap", async (c) => {
  const parsed = swapMealPlanSchema.safeParse(await readBody(c));
  if (!parsed.success) {
    return c.json({ error: "Invalid payload", details: parsed.error.flatten() }, 400);
  }
  await requireFeature(c.get("user"), "mealPlanSwap");
  return c.json(await swapUserMeal(c.get("user"), parsed.data));
});

v1.onError((error, c) => {
  const status = errorStatus(error);
  if (status === 401) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  if (status === 402) {
    return c.json({ error: "Upgrade required" }, 402);
  }
  if (status === 409) {
    return c.json({ error: "Use checkout" }, 409);
  }
  return c.json({ error: "Request failed" }, 500);
});
