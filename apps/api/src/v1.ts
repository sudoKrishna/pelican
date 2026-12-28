import { Hono } from "hono";
import {
  authSessionRequestSchema,
  completeDrillSchema,
  createCoachMessageSchema,
  createMealSchema,
  createProtocolItemSchema,
  createScanSchema,
  logHydrationSchema,
  normalizeProtocolPillar,
  onboardingProfileSchema,
  patchProfileSchema,
  timeOfDaySchema,
  toggleProtocolSchema,
} from "@pelican/shared";
import {
  addProtocolItem,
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
  if (c.req.path === "/auth/session" || c.req.path.endsWith("/auth/session")) {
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
  return c.json(await createUserScan(c.get("user"), parsed.data), 201);
});

v1.get("/scans/:id", async (c) => {
  const scan = await getUserScan(c.get("user"), c.req.param("id"));
  if (!scan) {
    return c.json({ error: "Scan not found" }, 404);
  }
  return c.json(scan);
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
  return c.json(await postCoachMessage(c.get("user"), parsed.data.content), 201);
});

v1.onError((error, c) => {
  const status = errorStatus(error);
  if (status === 401) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  return c.json({ error: "Request failed" }, 500);
});
