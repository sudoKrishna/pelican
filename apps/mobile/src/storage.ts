import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  DEFAULT_ONBOARDING_ANSWERS,
  faceScanSchema,
  onboardingStateSchema,
  type FaceScanResult,
  type OnboardingState,
} from "@pelican/shared";

const STORAGE_KEY = "pelican.onboarding.v4";
const DAILY_KEY = "pelican.daily.v1";
const SCANS_KEY = "pelican.scans.v1";
const COACH_KEY = "pelican.coach.v1";
const SCAN_DRAFT_KEY = "pelican.scanDraft.v1";
const UI_KEY = "pelican.ui.v1";

export const EMPTY_ONBOARDING_STATE: OnboardingState = {
  completed: false,
  step: 1,
  answers: { ...DEFAULT_ONBOARDING_ANSWERS },
  plan: null,
  session: null,
};

export type MealLog = {
  id: string;
  label: string;
  calories: number;
  protein: number;
  sodiumMg: number;
  loggedAt: string;
};

export type DailyState = {
  date: string;
  checklist: Record<string, boolean>;
  waterMl: number;
  calories: number;
  protein: number;
  sodiumMg: number;
  meals: MealLog[];
  completedDays: string[];
};

export type CoachMessage = {
  id: string;
  role: "user" | "coach";
  text: string;
  createdAt: string;
};

export function todayKey(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export type ScanDraftContext = "onboarding" | "rescan";
export type ScanDraftAngle = "front" | "side";

export type ScanDraft = {
  context: ScanDraftContext;
  frontUri: string | null;
  sideUri: string | null;
  angle: ScanDraftAngle;
  pending: boolean;
};

export type DashboardTab = "today" | "scan" | "protocol" | "coach";

export type DashboardUiState = {
  tab: DashboardTab;
  scanCapturing: boolean;
};

export const EMPTY_DASHBOARD_UI_STATE: DashboardUiState = {
  tab: "today",
  scanCapturing: false,
};

export function emptyDailyState(date = todayKey()): DailyState {
  return {
    date,
    checklist: {},
    waterMl: 0,
    calories: 0,
    protein: 0,
    sodiumMg: 0,
    meals: [],
    completedDays: [],
  };
}

function emptyOnboardingState(): OnboardingState {
  return {
    ...EMPTY_ONBOARDING_STATE,
    answers: { ...DEFAULT_ONBOARDING_ANSWERS },
  };
}

function coerceOnboardingState(raw: unknown): OnboardingState {
  const parsed = onboardingStateSchema.safeParse(raw);
  if (parsed.success) {
    return parsed.data;
  }
  if (!raw || typeof raw !== "object") {
    return emptyOnboardingState();
  }
  const value = raw as {
    completed?: unknown;
    step?: unknown;
    answers?: unknown;
    plan?: unknown;
    session?: unknown;
  };
  const answers =
    value.answers && typeof value.answers === "object"
      ? { ...DEFAULT_ONBOARDING_ANSWERS, ...(value.answers as object) }
      : { ...DEFAULT_ONBOARDING_ANSWERS };
  const merged = {
    completed: Boolean(value.completed),
    step: typeof value.step === "number" ? value.step : 1,
    answers,
    plan: value.plan ?? null,
    session: value.session ?? null,
  };
  const retry = onboardingStateSchema.safeParse(merged);
  return retry.success ? retry.data : emptyOnboardingState();
}

export async function readOnboardingState(): Promise<OnboardingState> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return emptyOnboardingState();
      }
      return coerceOnboardingState(JSON.parse(raw));
    } catch {
      if (attempt === 2) {
        return emptyOnboardingState();
      }
      await new Promise((resolve) => setTimeout(resolve, 40 * (attempt + 1)));
    }
  }
  return emptyOnboardingState();
}

export async function writeOnboardingState(state: OnboardingState) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function isScanDraft(value: unknown): value is ScanDraft {
  if (!value || typeof value !== "object") {
    return false;
  }
  const draft = value as Partial<ScanDraft>;
  return (
    (draft.context === "onboarding" || draft.context === "rescan") &&
    (draft.angle === "front" || draft.angle === "side") &&
    (draft.frontUri === null || typeof draft.frontUri === "string") &&
    (draft.sideUri === null || typeof draft.sideUri === "string") &&
    typeof draft.pending === "boolean"
  );
}

export async function readScanDraft(): Promise<ScanDraft | null> {
  try {
    const raw = await AsyncStorage.getItem(SCAN_DRAFT_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as unknown;
    return isScanDraft(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function writeScanDraft(draft: ScanDraft) {
  await AsyncStorage.setItem(SCAN_DRAFT_KEY, JSON.stringify(draft));
}

export async function clearScanDraft() {
  await AsyncStorage.removeItem(SCAN_DRAFT_KEY);
}

function isDashboardTab(value: unknown): value is DashboardTab {
  return (
    value === "today" ||
    value === "scan" ||
    value === "protocol" ||
    value === "coach"
  );
}

export async function readDashboardUiState(): Promise<DashboardUiState> {
  try {
    const raw = await AsyncStorage.getItem(UI_KEY);
    if (!raw) {
      return { ...EMPTY_DASHBOARD_UI_STATE };
    }
    const parsed = JSON.parse(raw) as Partial<DashboardUiState>;
    return {
      tab: isDashboardTab(parsed.tab) ? parsed.tab : "today",
      scanCapturing: Boolean(parsed.scanCapturing),
    };
  } catch {
    return { ...EMPTY_DASHBOARD_UI_STATE };
  }
}

export async function writeDashboardUiState(state: DashboardUiState) {
  await AsyncStorage.setItem(UI_KEY, JSON.stringify(state));
}

export async function resetOnboardingState(
  language = EMPTY_ONBOARDING_STATE.answers.language,
): Promise<OnboardingState> {
  const next: OnboardingState = {
    completed: false,
    step: 1,
    answers: { ...DEFAULT_ONBOARDING_ANSWERS, language },
    plan: null,
    session: null,
  };
  await writeOnboardingState(next);
  await Promise.all([
    AsyncStorage.removeItem(DAILY_KEY),
    AsyncStorage.removeItem(SCANS_KEY),
    AsyncStorage.removeItem(COACH_KEY),
    AsyncStorage.removeItem(SCAN_DRAFT_KEY),
    AsyncStorage.removeItem(UI_KEY),
  ]);
  return next;
}

export async function readDailyState(): Promise<DailyState> {
  const today = todayKey();
  try {
    const raw = await AsyncStorage.getItem(DAILY_KEY);
    if (!raw) {
      return emptyDailyState(today);
    }
    const parsed = JSON.parse(raw) as DailyState;
    if (parsed.date === today) {
      return {
        ...emptyDailyState(today),
        ...parsed,
        meals: parsed.meals ?? [],
        checklist: parsed.checklist ?? {},
        completedDays: parsed.completedDays ?? [],
      };
    }
    return {
      ...emptyDailyState(today),
      completedDays: parsed.completedDays ?? [],
    };
  } catch {
    return emptyDailyState(today);
  }
}

export async function writeDailyState(state: DailyState) {
  await AsyncStorage.setItem(DAILY_KEY, JSON.stringify(state));
}

export async function readScanHistory(): Promise<FaceScanResult[]> {
  try {
    const raw = await AsyncStorage.getItem(SCANS_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .map((item) => faceScanSchema.safeParse(item))
      .filter((item) => item.success)
      .map((item) => item.data);
  } catch {
    return [];
  }
}

export async function writeScanHistory(scans: FaceScanResult[]) {
  await AsyncStorage.setItem(SCANS_KEY, JSON.stringify(scans));
}

export async function appendScan(scan: FaceScanResult): Promise<FaceScanResult[]> {
  const history = await readScanHistory();
  const next = [...history, scan];
  await writeScanHistory(next);
  return next;
}

export async function readCoachMessages(): Promise<CoachMessage[]> {
  try {
    const raw = await AsyncStorage.getItem(COACH_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as CoachMessage[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function writeCoachMessages(messages: CoachMessage[]) {
  await AsyncStorage.setItem(COACH_KEY, JSON.stringify(messages));
}
