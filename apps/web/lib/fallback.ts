import {
  createSampleDashboard,
  dashboardSchema,
  toggleMilestoneLocally,
  type Dashboard,
} from "@pelican/shared";

const STORAGE_KEY = "pelican.local.v1";

export function readLocalDashboard(): Dashboard {
  if (typeof window === "undefined") {
    return createSampleDashboard();
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createSampleDashboard();
    }
    return dashboardSchema.parse(JSON.parse(raw));
  } catch {
    return createSampleDashboard();
  }
}

export function writeLocalDashboard(dashboard: Dashboard) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(dashboard));
}

export function toggleLocalMilestone(id: string): Dashboard {
  const next = toggleMilestoneLocally(readLocalDashboard(), id);
  writeLocalDashboard(next);
  return next;
}
