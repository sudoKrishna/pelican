import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  DEFAULT_ONBOARDING_ANSWERS,
  onboardingStateSchema,
  type OnboardingState,
} from "@pelican/shared";

const STORAGE_KEY = "pelican.onboarding.v2";

export const EMPTY_ONBOARDING_STATE: OnboardingState = {
  completed: false,
  step: 1,
  answers: { ...DEFAULT_ONBOARDING_ANSWERS },
  plan: null,
  session: null,
};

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
  return next;
}
