import { z } from "zod";

export * from "./plan.js";
export * from "./looks.js";
export * from "./backend.js";
export * from "./meal-plan.js";
export * from "./billing.js";
export * from "./concerns.js";
export * from "./remedies.js";
export * from "./next-up.js";
export * from "./concern-trend.js";
export * from "./indian-foods.js";
export * from "./diet-chart.js";

export const milestoneStatusSchema = z.enum(["OPEN", "DONE"]);
export type MilestoneStatus = z.infer<typeof milestoneStatusSchema>;

export const milestoneSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string(),
  category: z.string().min(1),
  sortOrder: z.number().int(),
  status: milestoneStatusSchema,
  completedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Milestone = z.infer<typeof milestoneSchema>;

export const dailyStreakSchema = z.object({
  id: z.string().min(1),
  currentStreak: z.number().int().nonnegative(),
  longestStreak: z.number().int().nonnegative(),
  lastActiveOn: z.string().nullable(),
  updatedAt: z.string(),
});
export type DailyStreak = z.infer<typeof dailyStreakSchema>;

export const progressSchema = z.object({
  completed: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
  percent: z.number().min(0).max(100),
  streak: dailyStreakSchema,
});
export type Progress = z.infer<typeof progressSchema>;

export const dashboardSchema = z.object({
  milestones: z.array(milestoneSchema),
  progress: progressSchema,
  spotlightId: z.string().nullable(),
});
export type Dashboard = z.infer<typeof dashboardSchema>;

export const toggleMilestoneSchema = z.object({
  status: milestoneStatusSchema.optional(),
});
export type ToggleMilestoneInput = z.infer<typeof toggleMilestoneSchema>;

export const healthSchema = z.object({
  status: z.literal("ok"),
  db: z.enum(["up", "down"]),
  timestamp: z.string(),
});
export type Health = z.infer<typeof healthSchema>;

export const SAMPLE_MILESTONES: Milestone[] = [
  {
    id: "local-1",
    title: "Morning pages",
    summary: "Write three pages before opening messages.",
    category: "Focus",
    sortOrder: 1,
    status: "DONE",
    completedAt: "2026-12-28T08:10:00.000Z",
    createdAt: "2026-12-20T09:00:00.000Z",
    updatedAt: "2026-12-28T08:10:00.000Z",
  },
  {
    id: "local-2",
    title: "Deep work block",
    summary: "Ninety minutes on the Pelican brief, notifications off.",
    category: "Craft",
    sortOrder: 2,
    status: "OPEN",
    completedAt: null,
    createdAt: "2026-12-20T09:00:00.000Z",
    updatedAt: "2026-12-20T09:00:00.000Z",
  },
  {
    id: "local-3",
    title: "Walk the long way",
    summary: "Twenty minutes outside with no headphones.",
    category: "Body",
    sortOrder: 3,
    status: "OPEN",
    completedAt: null,
    createdAt: "2026-12-20T09:00:00.000Z",
    updatedAt: "2026-12-20T09:00:00.000Z",
  },
  {
    id: "local-4",
    title: "Close the loop",
    summary: "Reply to the two threads that unblock tomorrow.",
    category: "People",
    sortOrder: 4,
    status: "OPEN",
    completedAt: null,
    createdAt: "2026-12-20T09:00:00.000Z",
    updatedAt: "2026-12-20T09:00:00.000Z",
  },
  {
    id: "local-5",
    title: "Evening review",
    summary: "Mark what moved and set tomorrow's spotlight.",
    category: "Reflect",
    sortOrder: 5,
    status: "OPEN",
    completedAt: null,
    createdAt: "2026-12-20T09:00:00.000Z",
    updatedAt: "2026-12-20T09:00:00.000Z",
  },
];

export const SAMPLE_STREAK: DailyStreak = {
  id: "local-streak",
  currentStreak: 4,
  longestStreak: 11,
  lastActiveOn: "2026-12-27",
  updatedAt: "2026-12-27T21:00:00.000Z",
};

export function computeProgress(
  milestones: Milestone[],
  streak: DailyStreak,
): Progress {
  const total = milestones.length;
  const completed = milestones.filter((item) => item.status === "DONE").length;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);

  return { completed, total, percent, streak };
}

export function getSpotlight(milestones: Milestone[]): Milestone | null {
  const ordered = [...milestones].sort((a, b) => a.sortOrder - b.sortOrder);
  return ordered.find((item) => item.status === "OPEN") ?? ordered[0] ?? null;
}

export function createSampleDashboard(): Dashboard {
  const milestones = SAMPLE_MILESTONES.map((item) => ({ ...item }));
  const streak = { ...SAMPLE_STREAK };

  return {
    milestones,
    progress: computeProgress(milestones, streak),
    spotlightId: getSpotlight(milestones)?.id ?? null,
  };
}

export function toggleMilestoneLocally(
  dashboard: Dashboard,
  id: string,
): Dashboard {
  const now = new Date().toISOString();
  const milestones = dashboard.milestones.map((item) => {
    if (item.id !== id) {
      return item;
    }

    const nextStatus: MilestoneStatus = item.status === "DONE" ? "OPEN" : "DONE";
    return {
      ...item,
      status: nextStatus,
      completedAt: nextStatus === "DONE" ? now : null,
      updatedAt: now,
    };
  });

  return {
    milestones,
    progress: computeProgress(milestones, dashboard.progress.streak),
    spotlightId: getSpotlight(milestones)?.id ?? null,
  };
}

export * from "./meal-correction.js";
export * from "./meal-recognize.js";
export * from "./world-foods.js";
