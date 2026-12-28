import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createSampleDashboard,
  dashboardSchema,
  toggleMilestoneLocally,
  type Dashboard,
} from "@pelican/shared";

const STORAGE_KEY = "pelican.local.v1";

export async function readLocalDashboard(
  fallback: Dashboard = createSampleDashboard(),
): Promise<Dashboard> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return fallback;
    }
    return dashboardSchema.parse(JSON.parse(raw));
  } catch {
    return fallback;
  }
}

export async function writeLocalDashboard(dashboard: Dashboard) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(dashboard));
}

export async function toggleLocalMilestone(id: string): Promise<Dashboard> {
  const next = toggleMilestoneLocally(await readLocalDashboard(), id);
  await writeLocalDashboard(next);
  return next;
}
