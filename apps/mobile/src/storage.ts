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

export async function readOnboardingState(): Promise<OnboardingState> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        ...EMPTY_ONBOARDING_STATE,
        answers: { ...DEFAULT_ONBOARDING_ANSWERS },
      };
    }
    return onboardingStateSchema.parse(JSON.parse(raw));
  } catch {
    return {
      ...EMPTY_ONBOARDING_STATE,
      answers: { ...DEFAULT_ONBOARDING_ANSWERS },
    };
  }
}

export async function writeOnboardingState(state: OnboardingState) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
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
