import { z } from "zod";
import {
  faceShapeSchema,
  metricKeySchema,
  skinTypeSchema,
  sleepBandSchema,
  waterBandSchema,
  type FaceShape,
  type LooksProfile,
  type MetricKey,
  type SkinConcern,
  type SkinType,
  type SleepBand,
  type WaterBand,
} from "./looks.js";
import { concernTypeSchema, faceConcernSchema } from "./concerns.js";
import {
  goalSchema,
  sexSchema,
  workoutBandSchema,
  type Goal,
  type Sex,
  type WorkoutBand,
} from "./plan.js";

export const apiFocusAreaSchema = z.enum([
  "jawline",
  "skin",
  "eyes",
  "hair",
  "posture",
  "leanness_debloat",
]);
export type ApiFocusArea = z.infer<typeof apiFocusAreaSchema>;

export const apiSkinConcernSchema = z.enum([
  "acne",
  "puffiness",
  "dark_circles",
  "texture",
  "dullness",
]);
export type ApiSkinConcern = z.infer<typeof apiSkinConcernSchema>;

export const timeOfDaySchema = z.enum(["morning", "daytime", "night"]);
export type TimeOfDay = z.infer<typeof timeOfDaySchema>;

export const protocolPillarSchema = z.enum([
  "skin",
  "jaw_neck",
  "hair_grooming",
  "posture",
  "leanness_debloat",
]);
export type ProtocolPillar = z.infer<typeof protocolPillarSchema>;

export const coachRoleSchema = z.enum(["user", "assistant"]);
export type CoachRole = z.infer<typeof coachRoleSchema>;

export const bloatRiskSchema = z.enum(["low", "moderate", "high"]);
export type BloatRisk = z.infer<typeof bloatRiskSchema>;

export const drillIdSchema = z.enum(["chin-tucks", "wall-posture", "lymphatic"]);
export type DrillId = z.infer<typeof drillIdSchema>;

const FOCUS_ALIASES: Record<string, ApiFocusArea> = {
  jawline: "jawline",
  skin: "skin",
  eyes: "eyes",
  hair: "hair",
  posture: "posture",
  leanness: "leanness_debloat",
  leanness_debloat: "leanness_debloat",
};

const CONCERN_ALIASES: Record<string, ApiSkinConcern> = {
  acne: "acne",
  puffiness: "puffiness",
  texture: "texture",
  dullness: "dullness",
  dark_circles: "dark_circles",
  "dark-circles": "dark_circles",
};

const PILLAR_ALIASES: Record<string, ProtocolPillar> = {
  skin: "skin",
  jaw: "jaw_neck",
  jaw_neck: "jaw_neck",
  hair: "hair_grooming",
  hair_grooming: "hair_grooming",
  posture: "posture",
  leanness: "leanness_debloat",
  leanness_debloat: "leanness_debloat",
};

export function normalizeFocusArea(value: string): ApiFocusArea | null {
  return FOCUS_ALIASES[value] ?? null;
}

export function normalizeSkinConcern(value: string): ApiSkinConcern | null {
  return CONCERN_ALIASES[value] ?? null;
}

export function normalizeProtocolPillar(value: string): ProtocolPillar | null {
  return PILLAR_ALIASES[value] ?? null;
}

export const apiFocusAreaInputSchema = z
  .string()
  .transform((value, ctx) => {
    const normalized = normalizeFocusArea(value);
    if (!normalized) {
      ctx.addIssue({ code: "custom", message: "Invalid focus area" });
      return z.NEVER;
    }
    return normalized;
  });

export const apiSkinConcernInputSchema = z
  .string()
  .transform((value, ctx) => {
    const normalized = normalizeSkinConcern(value);
    if (!normalized) {
      ctx.addIssue({ code: "custom", message: "Invalid skin concern" });
      return z.NEVER;
    }
    return normalized;
  });

export const protocolPillarInputSchema = z
  .string()
  .transform((value, ctx) => {
    const normalized = normalizeProtocolPillar(value);
    if (!normalized) {
      ctx.addIssue({ code: "custom", message: "Invalid protocol pillar" });
      return z.NEVER;
    }
    return normalized;
  });

export const userProfileSchema = z.object({
  id: z.string().min(1),
  email: z.string().email(),
  displayName: z.string().nullable(),
  sex: sexSchema.nullable(),
  age: z.number().int().nullable(),
  heightCm: z.number().nullable(),
  weightKg: z.number().nullable(),
  targetWeightKg: z.number().nullable(),
  workoutFrequency: workoutBandSchema.nullable(),
  goal: goalSchema.nullable(),
  birthDate: z.string().nullable(),
  bmr: z.number().int().nullable(),
  tdee: z.number().int().nullable(),
  dailyCalories: z.number().int().nullable(),
  proteinGrams: z.number().int().nullable(),
  carbGrams: z.number().int().nullable(),
  fatGrams: z.number().int().nullable(),
  focusAreas: z.array(apiFocusAreaSchema),
  skinType: skinTypeSchema.nullable(),
  skinConcern: apiSkinConcernSchema.nullable(),
  sleepBaseline: z.number().nullable(),
  sleepBand: sleepBandSchema.nullable(),
  hydrationBaselineLiters: z.number().nullable(),
  waterBand: waterBandSchema.nullable(),
  faceShape: faceShapeSchema.nullable(),
  onboardingCompletedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type UserProfile = z.infer<typeof userProfileSchema>;

export const authSessionRequestSchema = z.object({
  email: z.string().email(),
  displayName: z.string().min(1).optional(),
});
export type AuthSessionRequest = z.infer<typeof authSessionRequestSchema>;

export const authSessionResponseSchema = z.object({
  userId: z.string().min(1),
  token: z.string().min(1),
  profile: userProfileSchema,
});
export type AuthSessionResponse = z.infer<typeof authSessionResponseSchema>;

export const onboardingProfileSchema = z.object({
  displayName: z.string().min(1).optional(),
  sex: sexSchema,
  age: z.number().int().min(13).max(90).optional(),
  birthDate: z.string().optional(),
  heightCm: z.number().positive(),
  weightKg: z.number().positive(),
  targetWeightKg: z.number().positive(),
  workoutFrequency: workoutBandSchema,
  goal: goalSchema,
  focusAreas: z.array(apiFocusAreaInputSchema).min(1),
  skinType: skinTypeSchema,
  skinConcern: apiSkinConcernInputSchema,
  sleepBaseline: z.number().positive().max(16).optional(),
  sleepBand: sleepBandSchema.optional(),
  hydrationBaselineLiters: z.number().positive().max(10).optional(),
  waterBand: waterBandSchema.optional(),
  faceShape: faceShapeSchema.optional(),
});
export type OnboardingProfileInput = z.infer<typeof onboardingProfileSchema>;

export const patchProfileSchema = onboardingProfileSchema.partial().extend({
  displayName: z.string().min(1).nullable().optional(),
  faceShape: faceShapeSchema.nullable().optional(),
});
export type PatchProfileInput = z.infer<typeof patchProfileSchema>;

export const metricNotesSchema = z.record(
  metricKeySchema,
  z.object({
    note: z.string(),
    guidance: z.string(),
  }),
);
export type MetricNotes = z.infer<typeof metricNotesSchema>;

export const faceScanRecordSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  frontPhotoUrl: z.string().nullable(),
  sidePhotoUrl: z.string().nullable(),
  frontMeta: z.record(z.string(), z.unknown()).nullable(),
  sideMeta: z.record(z.string(), z.unknown()).nullable(),
  overallScore: z.number(),
  potentialScore: z.number(),
  jawline: z.number(),
  skin: z.number(),
  symmetry: z.number(),
  eyes: z.number(),
  hair: z.number(),
  harmony: z.number(),
  topBottleneck: z.object({
    key: metricKeySchema,
    title: z.string(),
    advice: z.string(),
  }),
  faceShape: faceShapeSchema,
  metricNotes: metricNotesSchema,
  source: z.string().nullable(),
  scoringMode: z.enum(["deterministic", "vision"]),
  concerns: z.array(faceConcernSchema).default([]),
  scannedAt: z.string(),
  createdAt: z.string(),
});
export type FaceScanRecord = z.infer<typeof faceScanRecordSchema>;

export const scanTrendSchema = z.object({
  overallScore: z.number().nullable(),
  potentialScore: z.number().nullable(),
  jawline: z.number().nullable(),
  skin: z.number().nullable(),
  symmetry: z.number().nullable(),
  eyes: z.number().nullable(),
  hair: z.number().nullable(),
  harmony: z.number().nullable(),
});
export type ScanTrend = z.infer<typeof scanTrendSchema>;

export const createScanSchema = z.object({
  frontPhotoUrl: z.string().min(1).optional(),
  sidePhotoUrl: z.string().min(1).optional(),
  frontPhotoBase64: z.string().min(1).optional(),
  sidePhotoBase64: z.string().min(1).optional(),
  frontMeta: z.record(z.string(), z.unknown()).optional(),
  sideMeta: z.record(z.string(), z.unknown()).optional(),
  source: z.enum(["camera", "library", "guided"]).optional(),
  faceShape: faceShapeSchema.optional(),
});
export type CreateScanInput = z.infer<typeof createScanSchema>;

export const protocolItemSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  title: z.string().min(1),
  detail: z.string(),
  timeOfDay: timeOfDaySchema,
  pillar: protocolPillarSchema,
  drillId: drillIdSchema.nullable(),
  sortOrder: z.number().int(),
  custom: z.boolean(),
  completed: z.boolean(),
  completedAt: z.string().nullable(),
  createdAt: z.string(),
});
export type ProtocolChecklistItem = z.infer<typeof protocolItemSchema>;

export const createProtocolItemSchema = z.object({
  title: z.string().min(1),
  detail: z.string().optional(),
  timeOfDay: timeOfDaySchema,
  pillar: protocolPillarInputSchema,
  drillId: drillIdSchema.optional(),
});
export type CreateProtocolItemInput = z.infer<typeof createProtocolItemSchema>;

export const protocolFromConcernSchema = z.object({
  scanId: z.string().min(1),
  concernType: concernTypeSchema,
  track: z.enum(["natural", "chemical", "habits"]),
});
export type ProtocolFromConcernInput = z.infer<typeof protocolFromConcernSchema>;

export const toggleProtocolSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  completed: z.boolean().optional(),
});
export type ToggleProtocolInput = z.infer<typeof toggleProtocolSchema>;

export const completeDrillSchema = z.object({
  drillId: drillIdSchema,
  durationSeconds: z.number().int().positive(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});
export type CompleteDrillInput = z.infer<typeof completeDrillSchema>;

export const drillSessionSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  drillId: drillIdSchema,
  title: z.string(),
  durationSeconds: z.number().int().positive(),
  protocolItemId: z.string().nullable(),
  completedAt: z.string(),
});
export type DrillSessionRecord = z.infer<typeof drillSessionSchema>;

export const weeklyStreakDaySchema = z.object({
  date: z.string(),
  label: z.string(),
  completed: z.boolean(),
});
export type WeeklyStreakDay = z.infer<typeof weeklyStreakDaySchema>;

export const protocolStreakSchema = z.object({
  currentStreak: z.number().int().nonnegative(),
  longestStreak: z.number().int().nonnegative(),
  weekly: z.array(weeklyStreakDaySchema),
  completedDays: z.array(z.string()),
});
export type ProtocolStreak = z.infer<typeof protocolStreakSchema>;

export const debloatTodaySchema = z.object({
  date: z.string(),
  hydrationLiters: z.number(),
  hydrationTargetLiters: z.number(),
  sodiumMg: z.number().int(),
  calories: z.number().int(),
  proteinGrams: z.number(),
  calorieTarget: z.number().int().nullable(),
  proteinTarget: z.number().int().nullable(),
  debloatScore: z.number().int().min(0).max(100),
  status: z.string(),
  tone: z.enum(["good", "watch", "alert"]),
});
export type DebloatToday = z.infer<typeof debloatTodaySchema>;

export const logHydrationSchema = z.object({
  liters: z.number().positive().max(10),
  mode: z.enum(["add", "set"]).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});
export type LogHydrationInput = z.infer<typeof logHydrationSchema>;

export const mealLogSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  name: z.string().min(1),
  calories: z.number().int().nonnegative(),
  proteinGrams: z.number().nonnegative(),
  carbGrams: z.number().nonnegative(),
  fatGrams: z.number().nonnegative(),
  sodiumMg: z.number().int().nonnegative(),
  bloatRisk: bloatRiskSchema,
  bloatScore: z.number().int().min(0).max(100),
  bloatTip: z.string(),
  date: z.string(),
  loggedAt: z.string(),
});
export type MealLogRecord = z.infer<typeof mealLogSchema>;

export const mealItemSchema = z.object({
  sodiumMg: z.number().nonnegative().optional(),
  name: z.string().min(1),
  portion: z.string().min(1),
  calories: z.number().nonnegative(),
  proteinGrams: z.number().nonnegative(),
  carbGrams: z.number().nonnegative(),
  fatGrams: z.number().nonnegative(),
  iconKey: z.string().nullable().optional(),
  oily: z.boolean().optional(),
  sweet: z.boolean().optional(),
  foodId: z.string().optional(),
  grams: z.number().nonnegative().optional(),
  confidence: z.number().min(0).max(1).optional(),
  checkThis: z.boolean().optional(),
  description: z.string().optional(),
  estimate: z.boolean().optional(),
  nutritionSource: z.enum(["indian", "usda", "open-food-facts", "none"]).optional(),
  candidates: z
    .array(
      z.object({
        name: z.string(),
        confidence: z.number(),
        foodId: z.string().optional(),
      }),
    )
    .optional(),
});
export type MealItem = z.infer<typeof mealItemSchema>;

export const foodIconKeySchema = z.enum([
  "green-veg-bowl",
  "milk-bottle",
  "paneer-tofu",
  "banana",
  "curd-bowl",
  "dal-rice-bowl",
  "eggs",
  "water-glass",
  "oats",
  "roti",
  "chicken",
  "peanut-butter",
  "nuts",
  "sprouts",
  "shake",
  "salad",
  "fruit-bowl",
  "poha",
  "rajma-rice",
  "omelette",
]);
export type FoodIconKey = z.infer<typeof foodIconKeySchema>;

export const mealSuggestionSchema = z.object({
  text: z.string().min(1),
  iconKey: foodIconKeySchema.nullable(),
});
export type MealSuggestion = z.infer<typeof mealSuggestionSchema>;

export const mealAnalysisSchema = z.object({
  items: z.array(mealItemSchema),
  totals: z.object({
    calories: z.number().int().nonnegative(),
    proteinGrams: z.number().nonnegative(),
    carbGrams: z.number().nonnegative(),
    fatGrams: z.number().nonnegative(),
    sodiumMg: z.number().int().nonnegative(),
  }),
  sodiumMg: z.number().int().nonnegative(),
  bloatRisk: bloatRiskSchema,
  bloatScore: z.number().int().min(0).max(100),
  bloatTip: z.string(),
  summary: z.string().min(1),
  suggestions: z.array(mealSuggestionSchema),
  scoringMode: z.enum(["deterministic", "vision"]),
  confidence: z.number().min(0).max(1).optional(),
});
export type MealAnalysis = z.infer<typeof mealAnalysisSchema>;

export const analyzeMealSchema = z
  .object({
    photoBase64: z.string().min(1).optional(),
    photoBase64Second: z.string().min(1).optional(),
    photoUrl: z.string().min(1).optional(),
    description: z.string().min(1).optional(),
    hints: z.array(z.string().min(1)).max(8).optional(),
    mealSlot: z.enum(["breakfast", "lunch", "dinner", "snack"]).optional(),
    cuisine: z.enum(["north", "south", "west", "east"]).optional(),
    diet: z
      .enum([
        "balanced",
        "whole-food",
        "mediterranean",
        "flexitarian",
        "pescatarian",
        "vegetarian",
        "vegan",
        "low-carb",
        "keto",
      ])
      .optional(),
  })
  .refine(
    (value) => Boolean(value.photoBase64 || value.photoUrl || value.description),
    { message: "Provide a meal photo or description" },
  );
export type AnalyzeMealInput = z.infer<typeof analyzeMealSchema>;

export const mealCorrectionSchema = z.object({
  description: z.string().min(1).max(240),
  fromFoodId: z.string().min(1).optional(),
  toFoodId: z.string().min(1),
});
export type MealCorrectionInput = z.infer<typeof mealCorrectionSchema>;

export const createMealSchema = z
  .object({
    name: z.string().min(1).optional(),
    description: z.string().min(1).optional(),
    photoBase64: z.string().min(1).optional(),
    photoUrl: z.string().min(1).optional(),
    diet: analyzeMealSchema.shape.diet,
    calories: z.number().int().nonnegative().optional(),
    proteinGrams: z.number().nonnegative().optional(),
    carbGrams: z.number().nonnegative().optional(),
    fatGrams: z.number().nonnegative().optional(),
    sodiumMg: z.number().int().nonnegative().optional(),
    items: z.array(mealItemSchema).optional(),
    summary: z.string().optional(),
    portionMultiplier: z.number().positive().max(4).optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  })
  .refine(
    (value) =>
      Boolean(
        value.name ||
          value.description ||
          value.photoBase64 ||
          value.photoUrl ||
          (value.calories != null &&
            value.proteinGrams != null &&
            value.carbGrams != null &&
            value.fatGrams != null &&
            value.sodiumMg != null),
      ),
    { message: "Provide meal macros, a description, or a photo" },
  );
export type CreateMealInput = z.infer<typeof createMealSchema>;

export const coachMessageSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  role: coachRoleSchema,
  content: z.string(),
  createdAt: z.string(),
});
export type CoachMessageRecord = z.infer<typeof coachMessageSchema>;

export const createCoachMessageSchema = z.object({
  content: z.string().min(1),
});
export type CreateCoachMessageInput = z.infer<typeof createCoachMessageSchema>;

export const todayDashboardSchema = z.object({
  date: z.string(),
  profile: userProfileSchema,
  latestScan: faceScanRecordSchema.nullable(),
  score: z.object({
    overall: z.number().nullable(),
    potential: z.number().nullable(),
    delta: z.number().nullable(),
  }),
  focusBanner: z.object({
    title: z.string(),
    advice: z.string(),
    key: metricKeySchema.nullable(),
  }),
  streak: protocolStreakSchema,
  debloat: debloatTodaySchema,
  protocol: z.object({
    morning: z.array(protocolItemSchema),
    daytime: z.array(protocolItemSchema),
    night: z.array(protocolItemSchema),
  }),
  nutrition: z.object({
    calories: z.number(),
    calorieTarget: z.number().nullable(),
    proteinGrams: z.number(),
    proteinTarget: z.number().nullable(),
    hydrationLiters: z.number(),
    hydrationTargetLiters: z.number(),
  }),
});
export type TodayDashboard = z.infer<typeof todayDashboardSchema>;

export function sleepBandFromHours(hours: number | null | undefined): SleepBand | null {
  if (hours == null) {
    return null;
  }
  if (hours < 6) return "lt6";
  if (hours < 7) return "6-7";
  if (hours < 8) return "7-8";
  return "8+";
}

export function hoursFromSleepBand(band: SleepBand | null | undefined): number | null {
  if (band === "lt6") return 5.5;
  if (band === "6-7") return 6.5;
  if (band === "7-8") return 7.5;
  if (band === "8+") return 8.5;
  return null;
}

export function waterBandFromLiters(
  liters: number | null | undefined,
): WaterBand | null {
  if (liters == null) {
    return null;
  }
  if (liters < 1.5) return "lt1.5";
  if (liters < 2.5) return "1.5-2.5";
  if (liters < 3.5) return "2.5-3.5";
  return "3.5+";
}

export function litersFromWaterBand(band: WaterBand | null | undefined): number | null {
  if (band === "lt1.5") return 1.2;
  if (band === "1.5-2.5") return 2;
  if (band === "2.5-3.5") return 3;
  if (band === "3.5+") return 3.8;
  return null;
}

export function toLooksFocusAreas(
  areas: ApiFocusArea[],
): LooksProfile["focusAreas"] {
  return areas.map((area) => (area === "leanness_debloat" ? "leanness" : area));
}

export function toLooksSkinConcern(
  concern: ApiSkinConcern | null,
): SkinConcern | null {
  if (!concern) {
    return null;
  }
  return concern === "dark_circles" ? "dark-circles" : concern;
}

export function toLooksProfile(profile: {
  sex: Sex | null;
  birthDate: string | null;
  age: number | null;
  goal: Goal | null;
  workoutFrequency: WorkoutBand | null;
  focusAreas: ApiFocusArea[];
  skinType: SkinType | null;
  skinConcern: ApiSkinConcern | null;
  sleepBand: SleepBand | null;
  waterBand: WaterBand | null;
}): LooksProfile {
  const birthDate =
    profile.birthDate ??
    (profile.age
      ? `${new Date().getFullYear() - profile.age}-01-01`
      : "2000-03-15");

  return {
    sex: profile.sex,
    birthDate,
    goal: profile.goal,
    workouts: profile.workoutFrequency,
    focusAreas: toLooksFocusAreas(profile.focusAreas),
    skinType: profile.skinType,
    skinConcern: toLooksSkinConcern(profile.skinConcern),
    sleepBand: profile.sleepBand,
    waterBand: profile.waterBand,
  };
}

export function computeDebloatStatus(input: {
  hydrationLiters: number;
  hydrationTargetLiters: number;
  sodiumMg: number;
}): { status: string; tone: "good" | "watch" | "alert"; score: number } {
  const waterRatio =
    input.hydrationTargetLiters <= 0
      ? 0
      : Math.min(1, input.hydrationLiters / input.hydrationTargetLiters);
  const sodiumPenalty = Math.min(40, Math.max(0, (input.sodiumMg - 1500) / 25));
  const score = Math.max(
    0,
    Math.min(100, Math.round(waterRatio * 70 + 30 - sodiumPenalty)),
  );

  if (input.sodiumMg > 2000) {
    return { status: "Sodium high", tone: "alert", score };
  }
  if (input.hydrationLiters < input.hydrationTargetLiters * 0.45) {
    return { status: "Needs water", tone: "watch", score };
  }
  if (
    input.hydrationLiters >= input.hydrationTargetLiters * 0.8 &&
    input.sodiumMg <= 2000
  ) {
    return { status: "Debloat on track", tone: "good", score };
  }
  return { status: "Keep sipping", tone: "watch", score };
}

export function computeMealBloatRisk(input: {
  sodiumMg: number;
  calories: number;
}): { risk: BloatRisk; score: number; tip: string } {
  const sodiumScore = Math.min(100, Math.round((input.sodiumMg / 1200) * 100));
  const calorieBump = input.calories > 900 ? 8 : 0;
  const score = Math.min(100, sodiumScore + calorieBump);

  if (input.sodiumMg >= 800 || score >= 70) {
    return {
      risk: "high",
      score,
      tip: "This plate is salty. Pair it with extra water and keep the next meal lighter on sodium.",
    };
  }
  if (input.sodiumMg >= 400 || score >= 40) {
    return {
      risk: "moderate",
      score,
      tip: "Sodium is moderate. Drink a glass of water now and skip salty snacks later.",
    };
  }
  return {
    risk: "low",
    score,
    tip: "Low sodium load. This meal supports a tighter jawline tomorrow morning.",
  };
}

export function isoDate(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function weekDaysMonSun(now = new Date()): WeeklyStreakDay[] {
  const day = now.getUTCDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const monday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + mondayOffset),
  );
  const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday);
    date.setUTCDate(monday.getUTCDate() + index);
    return {
      date: date.toISOString().slice(0, 10),
      label: labels[index] ?? "Mon",
      completed: false,
    };
  });
}

export function computeProtocolStreak(
  completedDays: string[],
  today = isoDate(),
): ProtocolStreak {
  const unique = [...new Set(completedDays)].sort();
  const set = new Set(unique);
  const weekly = weekDaysMonSun(new Date(`${today}T00:00:00.000Z`)).map((day) => ({
    ...day,
    completed: set.has(day.date),
  }));

  let currentStreak = 0;
  const cursor = new Date(`${today}T00:00:00.000Z`);
  if (!set.has(today)) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  while (true) {
    const key = cursor.toISOString().slice(0, 10);
    if (!set.has(key)) {
      break;
    }
    currentStreak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  let longestStreak = 0;
  let run = 0;
  let previous: string | null = null;
  for (const day of unique) {
    if (previous) {
      const prevDate = new Date(`${previous}T00:00:00.000Z`);
      prevDate.setUTCDate(prevDate.getUTCDate() + 1);
      run = prevDate.toISOString().slice(0, 10) === day ? run + 1 : 1;
    } else {
      run = 1;
    }
    longestStreak = Math.max(longestStreak, run);
    previous = day;
  }

  return {
    currentStreak,
    longestStreak: Math.max(longestStreak, currentStreak),
    weekly,
    completedDays: unique,
  };
}

export function metricNotesFor(scores: Record<MetricKey, number>): MetricNotes {
  const notes = {} as MetricNotes;
  for (const key of metricKeySchema.options) {
    const score = scores[key];
    const band = score >= 8 ? "strong" : score >= 6.8 ? "steady" : "open";
    const copy: Record<MetricKey, Record<typeof band, string>> = {
      jawline: {
        strong: "The jaw reads defined in both front and profile.",
        steady: "Definition is present, with room to sharpen the angle.",
        open: "Softness or puffiness is muting the jawline right now.",
      },
      skin: {
        strong: "Texture looks even and the complexion is calm.",
        steady: "Skin is workable; consistency will lift clarity.",
        open: "Texture, dullness, or congestion is the main drag.",
      },
      symmetry: {
        strong: "Left and right features sit in a clean balance.",
        steady: "Minor asymmetry is normal and still photogenic.",
        open: "Posture, chewing, or lighting is exaggerating imbalance.",
      },
      eyes: {
        strong: "The eye area looks rested and open.",
        steady: "Eyes are clear, with a little room on darkness or puffiness.",
        open: "Sleep, salt, or fluid is showing up under the eyes.",
      },
      hair: {
        strong: "Hair and grooming frame the face cleanly.",
        steady: "The cut is fine; edges and density can still improve.",
        open: "Shape, hairline, or grooming is competing with the face.",
      },
      harmony: {
        strong: "Features sit together without one trait dominating.",
        steady: "The face is balanced; one lever will raise the whole read.",
        open: "A single bottleneck is pulling overall harmony down.",
      },
    };
    const guidance: Record<MetricKey, string> = {
      jawline:
        "Debloat first, then train the jaw and neck. Chin tucks, nasal breathing, and lower evening sodium move this score fastest.",
      skin: "A cleanser, treatment, and moisturizer matched to skin type beat a long routine. Sleep and SPF keep the gains.",
      symmetry:
        "Daily wall posture, even chewing, and consistent photo lighting make symmetry easier to read and improve.",
      eyes: "Sleep duration, morning water, and a cool compress reduce dark circles and under-eye puffiness.",
      hair: "Cut to the face shape, keep the neckline clean, and treat the scalp like skin.",
      harmony:
        "Harmony rises when the lowest trait improves. Stay with the weekly bottleneck instead of chasing every score.",
    };
    notes[key] = { note: copy[key][band], guidance: guidance[key] };
  }
  return notes;
}

export const DRILL_CATALOG: Record<
  DrillId,
  { title: string; seconds: number; pillar: ProtocolPillar; timeOfDay: TimeOfDay }
> = {
  "chin-tucks": {
    title: "Chin Tucks",
    seconds: 60,
    pillar: "jaw_neck",
    timeOfDay: "night",
  },
  "wall-posture": {
    title: "Wall Posture Hold",
    seconds: 90,
    pillar: "posture",
    timeOfDay: "daytime",
  },
  lymphatic: {
    title: "Morning Lymphatic De-Puff",
    seconds: 120,
    pillar: "leanness_debloat",
    timeOfDay: "morning",
  },
};

export type { FaceShape };
