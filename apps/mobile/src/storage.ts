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
const API_SESSION_KEY = "pelican.apiSession.v1";
const BILLING_KEY = "pelican.billing.v1";
const PROTOCOL_EXTRAS_KEY = "pelican.protocolExtras.v1";
const COACHMARK_KEY = "pelican.coachmarks.v1";
const CONCERN_HINT_KEY = "pelican.concernHint.v1";

export type ProtocolExtra = {
  id: string;
  pillar: "skin" | "jaw" | "hair" | "posture" | "leanness";
  title: string;
  detail: string;
};

const memoryStore = new Map<string, string>();
let nativeStorageUnavailable = false;

function memoryGetItem(key: string): string | null {
  return memoryStore.has(key) ? (memoryStore.get(key) ?? null) : null;
}

async function storageGetItem(key: string): Promise<string | null> {
  if (nativeStorageUnavailable) {
    return memoryGetItem(key);
  }
  try {
    const value = await AsyncStorage.getItem(key);
    if (value === null) {
      memoryStore.delete(key);
    } else {
      memoryStore.set(key, value);
    }
    return value;
  } catch {
    nativeStorageUnavailable = true;
    return memoryGetItem(key);
  }
}

async function storageSetItem(key: string, value: string): Promise<void> {
  memoryStore.set(key, value);
  if (nativeStorageUnavailable) {
    return;
  }
  try {
    await AsyncStorage.setItem(key, value);
  } catch {
    nativeStorageUnavailable = true;
  }
}

async function storageRemoveItem(key: string): Promise<void> {
  memoryStore.delete(key);
  if (nativeStorageUnavailable) {
    return;
  }
  try {
    await AsyncStorage.removeItem(key);
  } catch {
    nativeStorageUnavailable = true;
  }
}

export const EMPTY_ONBOARDING_STATE: OnboardingState = {
  completed: false,
  step: 1,
  answers: { ...DEFAULT_ONBOARDING_ANSWERS },
  plan: null,
  session: null,
};

export type MealLog = {
  carbs?:number; fat?:number; photoUri?:string;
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

export type DashboardTab = "today" | "scan" | "protocol" | "meals" | "coach";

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
      const raw = await storageGetItem(STORAGE_KEY);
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
  try {
    await storageSetItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Persistence is best-effort; callers must still be able to continue.
  }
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
    const raw = await storageGetItem(SCAN_DRAFT_KEY);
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
  try {
    await storageSetItem(SCAN_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Persistence is best-effort; callers must still be able to continue.
  }
}

export async function clearScanDraft() {
  try {
    await storageRemoveItem(SCAN_DRAFT_KEY);
  } catch {
    // Persistence is best-effort; callers must still be able to continue.
  }
}

function isDashboardTab(value: unknown): value is DashboardTab {
  return (
    value === "today" ||
    value === "scan" ||
    value === "protocol" ||
    value === "meals" ||
    value === "coach"
  );
}

export async function readDashboardUiState(): Promise<DashboardUiState> {
  try {
    const raw = await storageGetItem(UI_KEY);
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
  try {
    await storageSetItem(UI_KEY, JSON.stringify(state));
  } catch {
    // Persistence is best-effort; callers must still be able to continue.
  }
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
  try {
    await writeOnboardingState(next);
    await Promise.all([
      storageRemoveItem(DAILY_KEY),
      storageRemoveItem(SCANS_KEY),
      storageRemoveItem(COACH_KEY),
      storageRemoveItem(SCAN_DRAFT_KEY),
      storageRemoveItem(UI_KEY),
      storageRemoveItem(API_SESSION_KEY),
      storageRemoveItem(BILLING_KEY),
 ...[PROTOCOL_EXTRAS_KEY,COACHMARK_KEY,CONCERN_HINT_KEY,"pelican.mealHints.v1"].map(storageRemoveItem),
    ]);
  } catch {
    // Still return the reset state so replay can continue.
  }
  return next;
}

export async function readDailyState(): Promise<DailyState> {
  const today = todayKey();
  try {
    const raw = await storageGetItem(DAILY_KEY);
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
  try {
    await storageSetItem(DAILY_KEY, JSON.stringify(state));
  } catch {
    // Persistence is best-effort; callers must still be able to continue.
  }
}

export async function readScanHistory(): Promise<FaceScanResult[]> {
  try {
    const raw = await storageGetItem(SCANS_KEY);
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
  try {
    await storageSetItem(SCANS_KEY, JSON.stringify(scans));
  } catch {
    // Persistence is best-effort; callers must still be able to continue.
  }
}

export async function appendScan(scan: FaceScanResult): Promise<FaceScanResult[]> {
  const history = await readScanHistory();
  const next = [...history, scan];
  await writeScanHistory(next);
  return next;
}

export async function readCoachMessages(): Promise<CoachMessage[]> {
  try {
    const raw = await storageGetItem(COACH_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as CoachMessage[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export type ApiSession = {
  userId: string;
  token: string;
  email: string;
};

export async function readApiSession(): Promise<ApiSession | null> {
  try {
    const raw = await storageGetItem(API_SESSION_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<ApiSession>;
    if (
      typeof parsed.userId === "string" &&
      typeof parsed.token === "string" &&
      typeof parsed.email === "string"
    ) {
      return { userId: parsed.userId, token: parsed.token, email: parsed.email };
    }
    return null;
  } catch {
    return null;
  }
}

export async function writeApiSession(session: ApiSession) {
  try {
    await storageSetItem(API_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Session persistence is best-effort.
  }
}

export type LocalBilling = {
  plan: "plus" | "pro" | "premium" | null;
  status: "trial" | "active" | "expired" | "none";
};

export async function readLocalBilling(): Promise<LocalBilling> {
  try {
    const raw = await storageGetItem(BILLING_KEY);
    if (!raw) {
      return { plan: null, status: "none" };
    }
    const parsed = JSON.parse(raw) as LocalBilling;
    return {
      plan: parsed.plan ?? null,
      status: parsed.status ?? "none",
    };
  } catch {
    return { plan: null, status: "none" };
  }
}

export async function writeLocalBilling(billing: LocalBilling) {
  try {
    await storageSetItem(BILLING_KEY, JSON.stringify(billing));
  } catch {
    // Billing persistence is best-effort.
  }
}

export async function writeCoachMessages(messages: CoachMessage[]) {
  try {
    await storageSetItem(COACH_KEY, JSON.stringify(messages));
  } catch {
    // Persistence is best-effort; callers must still be able to continue.
  }
}

export async function readProtocolExtras(): Promise<ProtocolExtra[]> {
  try {
    const raw = await storageGetItem(PROTOCOL_EXTRAS_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as ProtocolExtra[]) : [];
  } catch {
    return [];
  }
}

export async function readCoachMarksDone(): Promise<boolean> {
  try {
    return (await storageGetItem(COACHMARK_KEY)) === "done";
  } catch {
    return false;
  }
}

export async function writeCoachMarksDone(): Promise<void> {
  try {
    await storageSetItem(COACHMARK_KEY, "done");
  } catch {
    // Coach marks can show again if persistence fails.
  }
}

export async function readConcernHintSeen(): Promise<boolean> {
  try {
    return (await storageGetItem(CONCERN_HINT_KEY)) === "seen";
  } catch {
    return false;
  }
}

export async function writeConcernHintSeen(): Promise<void> {
  try {
    await storageSetItem(CONCERN_HINT_KEY, "seen");
  } catch {
    // Hint can show again if persistence fails.
  }
}

export async function appendProtocolExtras(items: ProtocolExtra[]): Promise<ProtocolExtra[]> {
  const current = await readProtocolExtras();
  const next = [...current, ...items];
  try {
    await storageSetItem(PROTOCOL_EXTRAS_KEY, JSON.stringify(next));
  } catch {
    // Protocol extras stay in memory for this session if persistence fails.
  }
  return next;
}
