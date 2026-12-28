import { prisma } from "@pelican/db";
import {
  computeProgress,
  getSpotlight,
  type Dashboard,
  type DailyStreak,
  type Milestone,
  type MilestoneStatus,
} from "@pelican/shared";
import { pingDatabase, storeMode, todayIso } from "./runtime.js";
import { serializeMilestone, serializeStreak } from "./serialize.js";

export { pingDatabase };

const seedMilestones = [
  {
    title: "Morning pages",
    summary: "Write three pages before opening messages.",
    category: "Focus",
    sortOrder: 1,
    status: "DONE" as const,
    completedAt: new Date("2026-12-28T08:10:00.000Z"),
  },
  {
    title: "Deep work block",
    summary: "Ninety minutes on the Pelican brief, notifications off.",
    category: "Craft",
    sortOrder: 2,
  },
  {
    title: "Walk the long way",
    summary: "Twenty minutes outside with no headphones.",
    category: "Body",
    sortOrder: 3,
  },
  {
    title: "Close the loop",
    summary: "Reply to the two threads that unblock tomorrow.",
    category: "People",
    sortOrder: 4,
  },
  {
    title: "Evening review",
    summary: "Mark what moved and set tomorrow's spotlight.",
    category: "Reflect",
    sortOrder: 5,
  },
];

const memoryMilestones: Milestone[] = seedMilestones.map((item, index) => ({
  id: `memory-${index + 1}`,
  title: item.title,
  summary: item.summary,
  category: item.category,
  sortOrder: item.sortOrder,
  status: item.status ?? "OPEN",
  completedAt: item.completedAt?.toISOString() ?? null,
  createdAt: "2026-12-20T09:00:00.000Z",
  updatedAt: item.completedAt?.toISOString() ?? "2026-12-20T09:00:00.000Z",
}));

let memoryStreak: DailyStreak = {
  id: "memory-streak",
  currentStreak: 4,
  longestStreak: 11,
  lastActiveOn: "2026-12-27",
  updatedAt: "2026-12-27T21:00:00.000Z",
};

async function ensureSeeded() {
  const count = await prisma.milestone.count();
  if (count === 0) {
    await prisma.milestone.createMany({ data: seedMilestones });
  }

  const streak = await prisma.dailyStreak.findFirst();
  if (!streak) {
    await prisma.dailyStreak.create({
      data: {
        currentStreak: 4,
        longestStreak: 11,
        lastActiveOn: new Date("2026-12-27"),
      },
    });
  }
}

async function readStreak() {
  const existing = await prisma.dailyStreak.findFirst();
  if (existing) {
    return existing;
  }

  return prisma.dailyStreak.create({
    data: { currentStreak: 0, longestStreak: 0 },
  });
}

function todayUtcDate(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function daysBetween(from: Date, to: Date): number {
  const ms = to.getTime() - from.getTime();
  return Math.round(ms / 86_400_000);
}

async function touchStreak() {
  const streak = await readStreak();
  const today = todayUtcDate();
  const last = streak.lastActiveOn
    ? new Date(
        Date.UTC(
          streak.lastActiveOn.getUTCFullYear(),
          streak.lastActiveOn.getUTCMonth(),
          streak.lastActiveOn.getUTCDate(),
        ),
      )
    : null;

  if (last && daysBetween(last, today) === 0) {
    return streak;
  }

  const nextCurrent =
    last && daysBetween(last, today) === 1 ? streak.currentStreak + 1 : 1;

  return prisma.dailyStreak.update({
    where: { id: streak.id },
    data: {
      currentStreak: nextCurrent,
      longestStreak: Math.max(streak.longestStreak, nextCurrent),
      lastActiveOn: today,
    },
  });
}

function touchMemoryStreak() {
  const today = todayIso();
  if (memoryStreak.lastActiveOn === today) {
    return memoryStreak;
  }
  const yesterday = new Date(`${today}T00:00:00.000Z`);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const nextCurrent =
    memoryStreak.lastActiveOn === yesterday.toISOString().slice(0, 10)
      ? memoryStreak.currentStreak + 1
      : 1;
  memoryStreak = {
    ...memoryStreak,
    currentStreak: nextCurrent,
    longestStreak: Math.max(memoryStreak.longestStreak, nextCurrent),
    lastActiveOn: today,
    updatedAt: new Date().toISOString(),
  };
  return memoryStreak;
}

async function memoryDashboard(): Promise<Dashboard> {
  const milestones = memoryMilestones.map((item) => ({ ...item }));
  return {
    milestones,
    progress: computeProgress(milestones, { ...memoryStreak }),
    spotlightId: getSpotlight(milestones)?.id ?? null,
  };
}

export async function getDashboard(): Promise<Dashboard> {
  if ((await storeMode()) === "memory") {
    return memoryDashboard();
  }
  await ensureSeeded();
  const [rows, streakRow] = await Promise.all([
    prisma.milestone.findMany({ orderBy: { sortOrder: "asc" } }),
    readStreak(),
  ]);
  const milestones = rows.map(serializeMilestone);
  const streak = serializeStreak(streakRow);

  return {
    milestones,
    progress: computeProgress(milestones, streak),
    spotlightId: getSpotlight(milestones)?.id ?? null,
  };
}

export async function listMilestones() {
  const dashboard = await getDashboard();
  return dashboard.milestones;
}

export async function getMilestone(id: string) {
  if ((await storeMode()) === "memory") {
    return memoryMilestones.find((item) => item.id === id) ?? null;
  }
  await ensureSeeded();
  const row = await prisma.milestone.findUnique({ where: { id } });
  return row ? serializeMilestone(row) : null;
}

export async function toggleMilestone(id: string, status?: MilestoneStatus) {
  if ((await storeMode()) === "memory") {
    const current = memoryMilestones.find((item) => item.id === id);
    if (!current) {
      return null;
    }
    const nextStatus: MilestoneStatus =
      status ?? (current.status === "DONE" ? "OPEN" : "DONE");
    current.status = nextStatus;
    current.completedAt = nextStatus === "DONE" ? new Date().toISOString() : null;
    current.updatedAt = new Date().toISOString();
    if (nextStatus === "DONE") {
      touchMemoryStreak();
    }
    return { ...current };
  }

  await ensureSeeded();
  const current = await prisma.milestone.findUnique({ where: { id } });
  if (!current) {
    return null;
  }

  const nextStatus: MilestoneStatus =
    status ?? (current.status === "DONE" ? "OPEN" : "DONE");

  const updated = await prisma.milestone.update({
    where: { id },
    data: {
      status: nextStatus,
      completedAt: nextStatus === "DONE" ? new Date() : null,
    },
  });

  if (nextStatus === "DONE") {
    await touchStreak();
  }

  return serializeMilestone(updated);
}

export async function getProgress() {
  const dashboard = await getDashboard();
  return dashboard.progress;
}
