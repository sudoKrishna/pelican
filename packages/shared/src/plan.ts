import { z } from "zod";
import {
  faceScanSchema,
  focusAreaSchema,
  skinConcernSchema,
  skinTypeSchema,
  sleepBandSchema,
  waterBandSchema,
} from "./looks.js";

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

export const sexSchema = z.enum(["male", "female", "other"]);
export type Sex = z.infer<typeof sexSchema>;

export const workoutBandSchema = z.enum(["0-2", "3-5", "6+"]);
export type WorkoutBand = z.infer<typeof workoutBandSchema>;

export const hearAboutSchema = z.enum([
  "instagram",
  "facebook",
  "tiktok",
  "youtube",
  "google",
  "x",
  "friend",
  "play-store",
  "tv",
  "other",
]);
export type HearAbout = z.infer<typeof hearAboutSchema>;

export const blockerSchema = z.enum([
  "lack-of-consistency",
  "unhealthy-habits",
  "lack-of-support",
  "busy-schedule",
  "lack-of-meal-inspiration",
]);
export type Blocker = z.infer<typeof blockerSchema>;

export const dietSchema = z.enum([
  "balanced",
  "whole-food",
  "mediterranean",
  "flexitarian",
  "pescatarian",
  "vegetarian",
  "vegan",
  "low-carb",
  "keto",
]);
export type Diet = z.infer<typeof dietSchema>;

export const accomplishSchema = z.enum([
  "healthier",
  "energy",
  "motivated",
  "body",
]);
export type Accomplish = z.infer<typeof accomplishSchema>;

export const goalSchema = z.enum(["lose", "maintain", "gain"]);
export type Goal = z.infer<typeof goalSchema>;

export const heightUnitSchema = z.enum(["imperial", "metric"]);
export type HeightUnit = z.infer<typeof heightUnitSchema>;

export const weightUnitSchema = z.enum(["lbs", "kg"]);
export type WeightUnit = z.infer<typeof weightUnitSchema>;

export const onboardingAnswersSchema = z.object({
  language: languageCodeSchema,
  sex: sexSchema.nullable(),
  workouts: workoutBandSchema.nullable(),
  hearAbout: hearAboutSchema.nullable(),
  triedOtherApps: z.boolean().nullable(),
  heightCm: z.number().positive(),
  heightUnit: heightUnitSchema,
  weightKg: z.number().positive(),
  weightUnit: weightUnitSchema,
  birthDate: z.string(),
  worksWithTrainer: z.boolean().nullable(),
  goal: goalSchema.nullable(),
  desiredWeightKg: z.number().positive(),
  paceKgPerWeek: z.number().positive(),
  blockers: z.array(blockerSchema),
  diet: dietSchema.nullable(),
  accomplish: accomplishSchema.nullable(),
  notificationsEnabled: z.boolean().nullable(),
  addCalorieBurn: z.boolean().nullable(),
  rolloverCalories: z.boolean().nullable(),
  referralCode: z.string(),
  committed: z.boolean(),
  acceptedTerms: z.boolean(),
  marketingOptIn: z.boolean(),
  focusAreas: z.array(focusAreaSchema).default([]),
  skinType: skinTypeSchema.nullable().default(null),
  skinConcern: skinConcernSchema.nullable().default(null),
  sleepBand: sleepBandSchema.nullable().default(null),
  waterBand: waterBandSchema.nullable().default(null),
  faceScan: faceScanSchema.nullable().default(null),
});
export type OnboardingAnswers = z.infer<typeof onboardingAnswersSchema>;

export const customPlanSchema = z.object({
  goalKind: goalSchema,
  weightDeltaKg: z.number(),
  targetDate: z.string(),
  headline: z.string(),
  dailyCalories: z.number().int().positive(),
  proteinGrams: z.number().int().positive(),
  carbGrams: z.number().int().nonnegative(),
  fatGrams: z.number().int().positive(),
  healthScore: z.number().int().min(1).max(10),
  bmr: z.number().int().positive(),
  tdee: z.number().int().positive(),
  diet: dietSchema,
  paceKgPerWeek: z.number().positive(),
  monthsToGoal: z.number().nonnegative(),
  explanation: z.string().optional(),
});
export type CustomPlan = z.infer<typeof customPlanSchema>;

export const authSessionSchema = z.object({
  method: z.enum(["google", "email"]),
  email: z.string().nullable(),
  signedInAt: z.string(),
  userId: z.string().min(1).optional(),
  token: z.string().min(1).optional(),
});
export type AuthSession = z.infer<typeof authSessionSchema>;

export const ONBOARDING_STEP_COUNT = 27;

export const onboardingStateSchema = z.object({
  completed: z.boolean(),
  step: z.number().int().min(1).max(ONBOARDING_STEP_COUNT),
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
  triedOtherApps: null,
  heightCm: 170,
  heightUnit: "imperial",
  weightKg: 70,
  weightUnit: "kg",
  birthDate: "2000-03-15",
  worksWithTrainer: null,
  goal: null,
  desiredWeightKg: 65,
  paceKgPerWeek: 0.7,
  blockers: [],
  diet: null,
  accomplish: null,
  notificationsEnabled: null,
  addCalorieBurn: null,
  rolloverCalories: null,
  referralCode: "",
  committed: false,
  acceptedTerms: false,
  marketingOptIn: false,
  focusAreas: [],
  skinType: null,
  skinConcern: null,
  sleepBand: null,
  waterBand: null,
  faceScan: null,
};

const ACTIVITY: Record<WorkoutBand, number> = {
  "0-2": 1.375,
  "3-5": 1.55,
  "6+": 1.725,
};

export function kgToLbs(kg: number): number {
  return kg * 2.2046226218;
}

export function lbsToKg(lbs: number): number {
  return lbs / 2.2046226218;
}

export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  const totalInches = Math.round(cm / 2.54);
  return { feet: Math.floor(totalInches / 12), inches: totalInches % 12 };
}

export function feetInchesToCm(feet: number, inches: number): number {
  return Math.round((feet * 12 + inches) * 2.54);
}

export function ageFromBirthDate(birthDate: string, now = new Date()): number {
  const born = new Date(`${birthDate}T00:00:00`);
  if (Number.isNaN(born.getTime())) {
    return 29;
  }
  let age = now.getFullYear() - born.getFullYear();
  const monthDelta = now.getMonth() - born.getMonth();
  if (monthDelta < 0 || (monthDelta === 0 && now.getDate() < born.getDate())) {
    age -= 1;
  }
  return Math.max(13, Math.min(90, age));
}

export function mifflinStJeorBmr(input: {
  sex: Sex;
  weightKg: number;
  heightCm: number;
  age: number;
}): number {
  const base = 10 * input.weightKg + 6.25 * input.heightCm - 5 * input.age;
  if (input.sex === "male") {
    return Math.round(base + 5);
  }
  if (input.sex === "female") {
    return Math.round(base - 161);
  }
  return Math.round(base - 78);
}

export function estimateTdee(bmr: number, workouts: WorkoutBand): number {
  return Math.round(bmr * ACTIVITY[workouts]);
}

export function calorieFloor(sex: Sex | null): number {
  if (sex === "male") {
    return 1500;
  }
  if (sex === "female") {
    return 1200;
  }
  return 1350;
}

export function dailyCaloriesForPace(input: {
  tdee: number;
  goal: Goal;
  paceKgPerWeek: number;
  sex: Sex | null;
}): number {
  if (input.goal === "lose") {
    const paceDeficit = (Math.max(0.1, input.paceKgPerWeek) * 7700) / 7;
    const cappedDeficit = Math.min(paceDeficit, input.tdee * 0.25);
    return Math.max(calorieFloor(input.sex), Math.round(input.tdee - cappedDeficit));
  }
  if (input.goal === "gain") {
    const surplus = Math.min(500, Math.max(250, Math.round(input.paceKgPerWeek * 1000)));
    return Math.round(input.tdee + surplus);
  }
  return Math.round(input.tdee);
}

export type NutritionTargets = {
  bmr: number;
  tdee: number;
  dailyCalories: number;
  proteinGrams: number;
  carbGrams: number;
  fatGrams: number;
  proteinPerKg: number;
  fatPerKg: number;
  paceKgPerWeek: number;
  goal: Goal;
  explanation: string;
};

function formatKcal(value: number): string {
  return Math.round(value).toLocaleString("en-US");
}

export function proteinPerKgForGoal(goal: Goal): number {
  if (goal === "lose") return 2.2;
  if (goal === "gain") return 2.0;
  return 1.6;
}

export function nutritionExplanation(input: {
  tdee: number;
  dailyCalories: number;
  goal: Goal;
  paceKgPerWeek: number;
}): string {
  const burn = formatKcal(input.tdee);
  const eat = formatKcal(input.dailyCalories);
  if (input.goal === "lose") {
    return `You burn about ${burn}. You're eating ${eat} to lose ${formatKg(input.paceKgPerWeek)} kg a week.`;
  }
  if (input.goal === "gain") {
    return `You burn about ${burn}. You're eating ${eat} to gain ${formatKg(input.paceKgPerWeek)} kg a week.`;
  }
  return `You burn about ${burn}. You're eating ${eat} to hold your weight.`;
}

export function computeNutritionTargets(input: {
  sex: Sex | null;
  birthDate?: string | null;
  age?: number | null;
  heightCm: number;
  weightKg: number;
  workouts: WorkoutBand | null;
  goal: Goal | null;
  paceKgPerWeek?: number | null;
  now?: Date;
}): NutritionTargets {
  const sex = input.sex ?? "female";
  const workouts = input.workouts ?? "3-5";
  const goal = input.goal ?? "lose";
  const age =
    input.age ??
    (input.birthDate ? ageFromBirthDate(input.birthDate, input.now) : 29);
  const bmr = mifflinStJeorBmr({
    sex,
    weightKg: input.weightKg,
    heightCm: input.heightCm,
    age,
  });
  const tdee = estimateTdee(bmr, workouts);
  const paceKgPerWeek =
    goal === "maintain" ? 0.25 : Math.max(0.1, input.paceKgPerWeek ?? 0.5);
  const dailyCalories = dailyCaloriesForPace({
    tdee,
    goal,
    paceKgPerWeek,
    sex,
  });
  const proteinPerKg = proteinPerKgForGoal(goal);
  const fatPerKg = 0.8;
  const proteinGrams = Math.max(1, Math.round(input.weightKg * proteinPerKg));
  const fatGrams = Math.max(1, Math.round(input.weightKg * fatPerKg));
  const remaining = dailyCalories - proteinGrams * 4 - fatGrams * 9;
  const carbGrams = Math.max(0, Math.round(remaining / 4));
  return {
    bmr,
    tdee,
    dailyCalories,
    proteinGrams,
    carbGrams,
    fatGrams,
    proteinPerKg,
    fatPerKg,
    paceKgPerWeek,
    goal,
    explanation: nutritionExplanation({
      tdee,
      dailyCalories,
      goal,
      paceKgPerWeek,
    }),
  };
}

export function monthsToReachGoal(input: {
  currentKg: number;
  desiredKg: number;
  paceKgPerWeek: number;
}): number {
  const delta = Math.abs(input.desiredKg - input.currentKg);
  if (delta < 0.05 || input.paceKgPerWeek <= 0) {
    return 0;
  }
  return Math.max(0.5, Math.round((delta / input.paceKgPerWeek / 4.345) * 10) / 10);
}

export function daysToReachGoal(input: {
  currentKg: number;
  desiredKg: number;
  paceKgPerWeek: number;
  goal: Goal;
}): number {
  if (
    input.goal === "maintain" ||
    Math.abs(input.desiredKg - input.currentKg) < 0.05
  ) {
    return 28;
  }
  const pace = Math.max(0.1, input.paceKgPerWeek);
  return Math.max(
    14,
    Math.round((Math.abs(input.desiredKg - input.currentKg) / pace) * 7),
  );
}

export function projectedWeightKg(input: {
  currentKg: number;
  desiredKg: number;
  paceKgPerWeek: number;
  goal: Goal;
  day: number;
}): number {
  if (input.goal === "maintain") {
    return input.currentKg;
  }
  const desired = input.desiredKg;
  const direction = desired >= input.currentKg ? 1 : -1;
  const moved =
    Math.max(0, input.day) * (Math.max(0.1, input.paceKgPerWeek) / 7);
  const next = input.currentKg + direction * moved;
  return direction < 0 ? Math.max(desired, next) : Math.min(desired, next);
}

export function healthScoreFor(answers: OnboardingAnswers): number {
  let score = 6;
  if (answers.workouts === "3-5") {
    score += 1;
  }
  if (answers.workouts === "6+") {
    score += 2;
  }
  if (
    answers.diet === "balanced" ||
    answers.diet === "mediterranean" ||
    answers.diet === "whole-food" ||
    answers.diet === "pescatarian"
  ) {
    score += 1;
  }
  if (answers.diet === "keto" || answers.diet === "low-carb") {
    score += 0;
  }
  if (answers.worksWithTrainer) {
    score += 1;
  }
  if (answers.blockers.length >= 3) {
    score -= 1;
  }
  return Math.max(3, Math.min(10, score));
}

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

function formatKg(value: number): string {
  return (Math.round(value * 10) / 10).toFixed(1);
}

export function generateCustomPlan(
  answers: OnboardingAnswers,
  now = new Date(),
): CustomPlan {
  const sex = answers.sex ?? "female";
  const workouts = answers.workouts ?? "3-5";
  const diet = answers.diet ?? "balanced";
  const goal = answers.goal ?? "lose";
  const age = ageFromBirthDate(answers.birthDate, now);
  const bmr = mifflinStJeorBmr({
    sex,
    weightKg: answers.weightKg,
    heightCm: answers.heightCm,
    age,
  });
  const tdee = estimateTdee(bmr, workouts);
  const desired =
    goal === "maintain" ? answers.weightKg : answers.desiredWeightKg;
  const weightDeltaKg = Math.round((desired - answers.weightKg) * 10) / 10;
  const paceKgPerWeek =
    goal === "maintain" ? 0.25 : Math.max(0.1, answers.paceKgPerWeek);
  const targets = computeNutritionTargets({
    sex,
    age,
    heightCm: answers.heightCm,
    weightKg: answers.weightKg,
    workouts,
    goal,
    paceKgPerWeek,
    now,
  });
  const dailyCalories = targets.dailyCalories;
  const proteinGrams = targets.proteinGrams;
  const carbGrams = targets.carbGrams;
  const fatGrams = targets.fatGrams;
  const months = monthsToReachGoal({
    currentKg: answers.weightKg,
    desiredKg: desired,
    paceKgPerWeek,
  });
  const days = daysToReachGoal({
    currentKg: answers.weightKg,
    desiredKg: desired,
    paceKgPerWeek,
    goal,
  });
  const target = addDays(now, days);
  const targetDate = target.toISOString().slice(0, 10);
  const dateLabel = formatTargetDate(target, answers.language);
  const absDelta = formatKg(Math.abs(weightDeltaKg));

  const headline =
    goal === "gain"
      ? `Gain ${absDelta} kg by ${dateLabel}`
      : goal === "lose"
        ? `Lean out ${absDelta} kg by ${dateLabel}`
        : `Hold a lean baseline through ${dateLabel}`;

  return {
    goalKind: goal,
    weightDeltaKg,
    targetDate,
    headline,
    dailyCalories,
    proteinGrams,
    carbGrams,
    fatGrams,
    healthScore: healthScoreFor(answers),
    bmr,
    tdee,
    diet,
    paceKgPerWeek,
    monthsToGoal: months,
    explanation: targets.explanation,
  };
}

export function createPlanMilestones(plan: CustomPlan) {
  const now = new Date().toISOString();
  return [
    {
      id: "plan-calories",
      title: `Stay near ${plan.dailyCalories} kcal`,
      summary: "Keep intake inside the leanness range so the face stays less puffy.",
      category: "Debloat",
      sortOrder: 1,
      status: "OPEN" as const,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "plan-protein",
      title: `Hit ${plan.proteinGrams}g protein`,
      summary: "Protein protects lean mass while the face and waist tighten.",
      category: "Leanness",
      sortOrder: 2,
      status: "OPEN" as const,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "plan-move",
      title: "Walk and hold posture",
      summary: "A short walk plus a neck drill keeps the jawline reading sharper.",
      category: "Posture",
      sortOrder: 3,
      status: "OPEN" as const,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "plan-review",
      title: "Night protocol",
      summary: "Finish skincare, hit the sleep cutoff, and set tomorrow's water.",
      category: "Skin",
      sortOrder: 4,
      status: "OPEN" as const,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    },
  ];
}
