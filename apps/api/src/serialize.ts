import type { DailyStreak as DbStreak, Milestone as DbMilestone } from "@pelican/db";
import type { DailyStreak, Milestone } from "@pelican/shared";

export function serializeMilestone(row: DbMilestone): Milestone {
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    category: row.category,
    sortOrder: row.sortOrder,
    status: row.status,
    completedAt: row.completedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function serializeStreak(row: DbStreak): DailyStreak {
  return {
    id: row.id,
    currentStreak: row.currentStreak,
    longestStreak: row.longestStreak,
    lastActiveOn: row.lastActiveOn
      ? row.lastActiveOn.toISOString().slice(0, 10)
      : null,
    updatedAt: row.updatedAt.toISOString(),
  };
}
