import { z } from "zod";

export const languageCodeSchema = z.enum([
  "en",
  "es",
  "fr",
  "de",
  "pt",
  "it",
  "ja",
  "ko",
  "zh",
]);
export type LanguageCode = z.infer<typeof languageCodeSchema>;

export const sexSchema = z.enum(["male", "female"]);
export type Sex = z.infer<typeof sexSchema>;

export const workoutBandSchema = z.enum(["0-2", "3-5", "6+"]);
export type WorkoutBand = z.infer<typeof workoutBandSchema>;

export const hearAboutSchema = z.enum([
  "instagram",
  "tiktok",
  "youtube",
  "app-store",
  "friend",
  "x",
  "other",
]);
export type HearAbout = z.infer<typeof hearAboutSchema>;

export const blockerSchema = z.enum([
  "unhealthy-habits",
  "lack-of-consistency",
  "busy-schedule",
  "lack-of-meal-inspiration",
]);
export type Blocker = z.infer<typeof blockerSchema>;

export const dietSchema = z.enum([
  "balanced",
  "mediterranean",
  "vegan",
  "low-carb",
  "keto",
  "paleo",
]);
export type Diet = z.infer<typeof dietSchema>;

export const accomplishSchema = z.enum([
  "healthier",
  "energy",
  "body",
]);
export type Accomplish = z.infer<typeof accomplishSchema>;

export const onboardingAnswersSchema = z.object({
  language: languageCodeSchema,
  sex: sexSchema.nullable(),
  workouts: workoutBandSchema.nullable(),
  hearAbout: hearAboutSchema.nullable(),
  blockers: z.array(blockerSchema),
  diet: dietSchema.nullable(),
  accomplish: accomplishSchema.nullable(),
  notificationsEnabled: z.boolean().nullable(),
  addCalorieBurn: z.boolean().nullable(),
  rolloverCalories: z.boolean().nullable(),
  committed: z.boolean(),
});
export type OnboardingAnswers = z.infer<typeof onboardingAnswersSchema>;

export const customPlanSchema = z.object({
  goalKind: z.enum(["lose", "gain", "maintain"]),
  pounds: z.number(),
  targetDate: z.string(),
  headline: z.string(),
  dailyCalories: z.number().int().positive(),
  proteinGrams: z.number().int().positive(),
  carbGrams: z.number().int().nonnegative(),
  fatGrams: z.number().int().positive(),
  bmr: z.number().int().positive(),
  tdee: z.number().int().positive(),
  diet: dietSchema,
});
export type CustomPlan = z.infer<typeof customPlanSchema>;

export const authSessionSchema = z.object({
  method: z.enum(["google", "email"]),
  email: z.string().nullable(),
  signedInAt: z.string(),
});
export type AuthSession = z.infer<typeof authSessionSchema>;

export const onboardingStateSchema = z.object({
  completed: z.boolean(),
  step: z.number().int().min(1).max(14),
  answers: onboardingAnswersSchema,
  plan: customPlanSchema.nullable(),
  session: authSessionSchema.nullable(),
});
export type OnboardingState = z.infer<typeof onboardingStateSchema>;

export const DEFAULT_ONBOARDING_ANSWERS: OnboardingAnswers = {
  language: "en",
  sex: null,
  workouts: null,
  hearAbout: null,
  blockers: [],
  diet: null,
  accomplish: null,
  notificationsEnabled: null,
  addCalorieBurn: null,
  rolloverCalories: null,
  committed: false,
};

const ACTIVITY: Record<WorkoutBand, number> = {
  "0-2": 1.375,
  "3-5": 1.55,
  "6+": 1.725,
};

const MACRO_SPLIT: Record<Diet, { protein: number; carbs: number; fat: number }> =
  {
    balanced: { protein: 0.3, carbs: 0.4, fat: 0.3 },
    mediterranean: { protein: 0.25, carbs: 0.45, fat: 0.3 },
    vegan: { protein: 0.22, carbs: 0.53, fat: 0.25 },
    "low-carb": { protein: 0.35, carbs: 0.2, fat: 0.45 },
    keto: { protein: 0.25, carbs: 0.05, fat: 0.7 },
    paleo: { protein: 0.3, carbs: 0.3, fat: 0.4 },
  };

function formatTargetDate(date: Date, language: LanguageCode): string {
  const locale =
    language === "zh"
      ? "zh-CN"
      : language === "ja"
        ? "ja-JP"
        : language === "ko"
          ? "ko-KR"
          : language === "pt"
            ? "pt-BR"
            : language;
  return date.toLocaleDateString(locale, { month: "long", day: "numeric" });
}

function addDays(from: Date, days: number): Date {
  const next = new Date(from);
  next.setDate(next.getDate() + days);
  return next;
}

export function generateCustomPlan(
  answers: OnboardingAnswers,
  now = new Date(),
): CustomPlan {
  const sex = answers.sex ?? "female";
  const workouts = answers.workouts ?? "3-5";
  const diet = answers.diet ?? "balanced";
  const accomplish = answers.accomplish ?? "healthier";

  const weightKg = sex === "male" ? 82 : 67;
  const heightCm = sex === "male" ? 178 : 165;
  const age = 29;
  const bmr = Math.round(
    sex === "male"
      ? 10 * weightKg + 6.25 * heightCm - 5 * age + 5
      : 10 * weightKg + 6.25 * heightCm - 5 * age - 161,
  );
  const tdee = Math.round(bmr * ACTIVITY[workouts]);

  let goalKind: CustomPlan["goalKind"] = "lose";
  let pounds = 6;
  let calorieDelta = -450;
  let days = 42;

  if (workouts === "6+" || accomplish === "energy") {
    if (workouts === "6+") {
      goalKind = "gain";
      pounds = 6;
      calorieDelta = 350;
      days = 48;
    } else {
      goalKind = "maintain";
      pounds = 0;
      calorieDelta = 0;
      days = 28;
    }
  } else if (accomplish === "body") {
    goalKind = "lose";
    pounds = 8;
    calorieDelta = -500;
    days = 56;
  }

  const dailyCalories = Math.max(1400, tdee + calorieDelta);
  const split = MACRO_SPLIT[diet];
  const proteinGrams = Math.round((dailyCalories * split.protein) / 4);
  const carbGrams = Math.round((dailyCalories * split.carbs) / 4);
  const fatGrams = Math.round((dailyCalories * split.fat) / 9);
  const target = addDays(now, days);
  const targetDate = target.toISOString().slice(0, 10);
  const dateLabel = formatTargetDate(target, answers.language);

  const headline =
    goalKind === "gain"
      ? `Gain ${pounds} lbs by ${dateLabel}`
      : goalKind === "lose"
        ? `Lose ${pounds} lbs by ${dateLabel}`
        : `Hold steady through ${dateLabel}`;

  return {
    goalKind,
    pounds,
    targetDate,
    headline,
    dailyCalories,
    proteinGrams,
    carbGrams,
    fatGrams,
    bmr,
    tdee,
    diet,
  };
}

export function createPlanMilestones(plan: CustomPlan) {
  const now = new Date().toISOString();
  return [
    {
      id: "plan-calories",
      title: `Stay near ${plan.dailyCalories} kcal`,
      summary: "Log meals and keep today's intake inside your custom range.",
      category: "Fuel",
      sortOrder: 1,
      status: "OPEN" as const,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "plan-protein",
      title: `Hit ${plan.proteinGrams}g protein`,
      summary: "Anchor each meal with a protein source that fits your diet.",
      category: "Macros",
      sortOrder: 2,
      status: "OPEN" as const,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "plan-move",
      title: "Move with intention",
      summary: "A short walk or workout keeps the plan honest.",
      category: "Body",
      sortOrder: 3,
      status: "OPEN" as const,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "plan-review",
      title: "Evening review",
      summary: "Check calories, macros, and tomorrow's first meal.",
      category: "Reflect",
      sortOrder: 4,
      status: "OPEN" as const,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    },
  ];
}
