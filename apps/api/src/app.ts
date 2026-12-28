import { Hono } from "hono";
import { cors } from "hono/cors";
import {
  healthSchema,
  toggleMilestoneSchema,
} from "@pelican/shared";
import { generateLegacyCoachReply } from "./coach.js";
import {
  getDashboard,
  getMilestone,
  getProgress,
  listMilestones,
  pingDatabase,
  toggleMilestone,
} from "./store.js";
import { v1 } from "./v1.js";

export const app = new Hono();

app.use(
  "*",
  cors({
    origin: process.env.CORS_ORIGIN ?? "*",
    allowMethods: ["GET", "PATCH", "POST", "PUT", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization", "X-User-Id"],
  }),
);

app.get("/health", async (c) => {
  const dbUp = await pingDatabase();
  return c.json(
    healthSchema.parse({
      status: "ok",
      db: dbUp ? "up" : "down",
      timestamp: new Date().toISOString(),
    }),
  );
});

app.get("/dashboard", async (c) => {
  try {
    return c.json(await getDashboard());
  } catch {
    return c.json({ error: "Database unavailable" }, 503);
  }
});

app.get("/milestones", async (c) => {
  try {
    return c.json(await listMilestones());
  } catch {
    return c.json({ error: "Database unavailable" }, 503);
  }
});

app.get("/milestones/:id", async (c) => {
  try {
    const milestone = await getMilestone(c.req.param("id"));
    if (!milestone) {
      return c.json({ error: "Milestone not found" }, 404);
    }
    return c.json(milestone);
  } catch {
    return c.json({ error: "Database unavailable" }, 503);
  }
});

app.patch("/milestones/:id", async (c) => {
  try {
    const body = await c.req.json().catch(() => ({}));
    const parsed = toggleMilestoneSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: "Invalid payload" }, 400);
    }

    const milestone = await toggleMilestone(c.req.param("id"), parsed.data.status);
    if (!milestone) {
      return c.json({ error: "Milestone not found" }, 404);
    }

    const dashboard = await getDashboard();
    return c.json({ milestone, dashboard });
  } catch {
    return c.json({ error: "Database unavailable" }, 503);
  }
});

app.post("/milestones/:id/toggle", async (c) => {
  try {
    const milestone = await toggleMilestone(c.req.param("id"));
    if (!milestone) {
      return c.json({ error: "Milestone not found" }, 404);
    }

    const dashboard = await getDashboard();
    return c.json({ milestone, dashboard });
  } catch {
    return c.json({ error: "Database unavailable" }, 503);
  }
});

app.post("/coach", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as {
    message?: unknown;
    plan?: { dailyCalories?: unknown; proteinGrams?: unknown };
    scan?: {
      overall?: unknown;
      potential?: unknown;
      faceShape?: unknown;
      bottleneckTitle?: unknown;
      bottleneckDetail?: unknown;
    } | null;
  };
  const message = typeof body.message === "string" ? body.message : "";
  const calories =
    typeof body.plan?.dailyCalories === "number" ? body.plan.dailyCalories : null;
  const scan = body.scan
    ? {
        overall: typeof body.scan.overall === "number" ? body.scan.overall : undefined,
        potential:
          typeof body.scan.potential === "number" ? body.scan.potential : undefined,
        faceShape:
          typeof body.scan.faceShape === "string" ? body.scan.faceShape : undefined,
        bottleneckTitle:
          typeof body.scan.bottleneckTitle === "string"
            ? body.scan.bottleneckTitle
            : undefined,
        bottleneckDetail:
          typeof body.scan.bottleneckDetail === "string"
            ? body.scan.bottleneckDetail
            : undefined,
      }
    : null;
  return c.json({
    reply: generateLegacyCoachReply({ message, calories, scan }),
  });
});

app.get("/progress", async (c) => {
  try {
    return c.json(await getProgress());
  } catch {
    return c.json({ error: "Database unavailable" }, 503);
  }
});

app.route("/api/v1", v1);
