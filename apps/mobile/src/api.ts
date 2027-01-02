import {
  dashboardSchema,
  faceScanRecordSchema,
  mealAnalysisSchema,
  mealPlanSchema,
  type CustomPlan,
  type Dashboard,
  type Diet,
  type FaceScanRecord,
  type FaceScanResult,
  type Goal,
  type MealAnalysis,
  type MealPlanRecord,
  type MealPlanSlot,
  type OnboardingAnswers,
  type PlanId,
} from "@pelican/shared";
import { readApiSession, writeApiSession, type ApiSession } from "./storage";

import {NativeModules,Platform} from "react-native";
const configured = process.env.EXPO_PUBLIC_API_URL || "http://localhost:4000";
function resolveApiUrl(){
 if(!__DEV__ || Platform.OS==="web") return configured;
 const script = NativeModules.SourceCode?.scriptURL as string | undefined;
 const host=script?.match(/^https?:\/\/([\d.]+):/)?.[1];
 if(!host || !/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) return configured;
 return configured.replace(/^http:\/\/(localhost|127\.0\.0\.1)(?=:|$)/,"http://"+host);
}
const API_URL=resolveApiUrl().replace(/\/$/,"");
export async function signOutRemote(){
 return (await authed("/api/v1/auth/logout",{method:"POST"},()=>true)).ok;
}

export type ApiResult<T> =
  | { ok: true; data: T; offline: false }
  | { ok: false; data: null; offline: boolean; status?: number };

async function request(
  path: string,
  init: RequestInit & { timeoutMs?: number; token?: string | null } = {},
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), init.timeoutMs ?? 8000);
  try {
    return await fetch(`${API_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
        ...(init.headers ?? {}),
      },
    });
  } finally {
    clearTimeout(timeout);
  }
}

async function authed<T>(
  path: string,
  init: RequestInit & { timeoutMs?: number } = {},
  parse: (value: unknown) => T,
): Promise<ApiResult<T>> {
  try {
    const session = await readApiSession();
    if (!session?.token) {
      return { ok: false, data: null, offline: false, status: 401 };
    }
    const response = await request(path, { ...init, token: session.token });
    if (!response.ok) {
      return { ok: false, data: null, offline: false, status: response.status };
    }
    return { ok: true, data: parse(await response.json()), offline: false };
  } catch {
    return { ok: false, data: null, offline: true };
  }
}

export async function pingApi(): Promise<boolean> {
  try {
    const response = await request("/health", { timeoutMs: 2500 });
    return response.ok;
  } catch {
    return false;
  }
}

export function accountEmail(entry: string): string {
  const value = entry.trim().toLowerCase();
  if (value.includes("@")) {
    return value;
  }
  const slug =
    value.replace(/[^a-z0-9]+/g, ".").replace(/^\.|\.$/g, "") || "user";
  return `${slug}@users.pelican.app`;
}

export async function createApiSession(input: {
  email: string;
  displayName?: string;
}): Promise<ApiSession | null> {
  try {
    const response = await request("/api/v1/auth/session", {
      method: "POST",
      timeoutMs: 8000,
      body: JSON.stringify(input),
    });
    if (!response.ok) {
      return null;
    }
    const payload = (await response.json()) as {
      userId?: unknown;
      token?: unknown;
    };
    if (typeof payload.userId !== "string" || typeof payload.token !== "string") {
      return null;
    }
    const session = {
      userId: payload.userId,
      token: payload.token,
      email: input.email,
    };
    await writeApiSession(session);
    return session;
  } catch {
    return null;
  }
}

export async function saveOnboardingRemote(
  answers: OnboardingAnswers,
  displayName?: string,
): Promise<boolean> {
  const result = await authed(
    "/api/v1/profile/onboarding",
    {
      method: "PUT",
      body: JSON.stringify({
        displayName,
        sex: answers.sex ?? "other",
        birthDate: answers.birthDate,
        heightCm: answers.heightCm,
        weightKg: answers.weightKg,
        targetWeightKg: answers.desiredWeightKg,
        workoutFrequency: answers.workouts ?? "3-5",
        goal: answers.goal ?? "lose",
        focusAreas: answers.focusAreas.length > 0 ? answers.focusAreas : ["jawline"],
        skinType: answers.skinType ?? "normal",
        skinConcern: answers.skinConcern ?? "texture",
        sleepBand: answers.sleepBand ?? undefined,
        waterBand: answers.waterBand ?? undefined,
        faceShape: answers.faceScan?.faceShape,
      }),
    },
    (value) => value,
  );
  return result.ok;
}

export function scanRecordToResult(
  record: FaceScanRecord,
  local?: { frontUri?: string | null; sideUri?: string | null },
): FaceScanResult {
  return {
    overall: record.overallScore,
    potential: record.potentialScore,
    jawline: record.jawline,
    skin: record.skin,
    symmetry: record.symmetry,
    eyes: record.eyes,
    hair: record.hair,
    harmony: record.harmony,
    faceShape: record.faceShape,
    bottleneckKey: record.topBottleneck.key,
    bottleneckTitle: record.topBottleneck.title,
    bottleneckDetail: record.topBottleneck.advice,
    scannedAt: record.scannedAt,
    source:
      record.source === "camera" || record.source === "library"
        ? record.source
        : "guided",
    frontUri: local?.frontUri ?? record.frontPhotoUrl,
    sideUri: local?.sideUri ?? record.sidePhotoUrl,
    id: record.id,
    concerns: record.concerns ?? [],
    scoringMode: record.scoringMode,
  };
}

export async function submitFaceScan(input: {
  frontPhotoBase64?: string;
  sidePhotoBase64?: string;
  source: FaceScanResult["source"];
  frontUri?: string | null;
  sideUri?: string | null;
}): Promise<FaceScanResult | null> {
  const result = await authed(
    "/api/v1/scans",
    {
      method: "POST",
      timeoutMs: 45_000,
      body: JSON.stringify({
        frontPhotoBase64: input.frontPhotoBase64,
        sidePhotoBase64: input.sidePhotoBase64,
        source: input.source,
      }),
    },
    (value) => faceScanRecordSchema.parse(value),
  );
  return result.ok
    ? scanRecordToResult(result.data, {
        frontUri: input.frontUri,
        sideUri: input.sideUri,
      })
    : null;
}

export async function sendCoachMessage(content: string): Promise<string | null> {
  const result = await authed(
    "/api/v1/coach/messages",
    {
      method: "POST",
      timeoutMs: 20_000,
      body: JSON.stringify({ content }),
    },
    (value) => value as { reply?: unknown },
  );
  return result.ok && typeof result.data.reply === "string" ? result.data.reply : null;
}

export async function toggleProtocolRemote(
  id: string,
  completed: boolean,
): Promise<boolean> {
  const result = await authed(
    `/api/v1/protocol/${id}/toggle`,
    { method: "PATCH", body: JSON.stringify({ completed }) },
    (value) => value,
  );
  return result.ok;
}

export async function fetchProtocolRemote(): Promise<
  Array<{ id: string; title: string; completed: boolean }> | null
> {
  const result = await authed("/api/v1/protocol", {}, (value) => value as {
    items?: Array<{ id: string; title: string; completed: boolean }>;
  });
  return result.ok ? (result.data.items ?? []) : null;
}

export async function logHydrationRemote(liters: number): Promise<boolean> {
  const result = await authed(
    "/api/v1/debloat/hydration",
    { method: "POST", body: JSON.stringify({ liters, mode: "add" }) },
    (value) => value,
  );
  return result.ok;
}

export async function analyzeMealRemote(input: {
  photoBase64?: string;
  photoBase64Second?: string;
  description?: string;
  diet?: Diet | null;
  hints?: string[];
  mealSlot?: "breakfast" | "lunch" | "dinner" | "snack";
  cuisine?: "north" | "south" | "west" | "east";
}): Promise<ApiResult<MealAnalysis>> {
  return authed(
    "/api/v1/meals/analyze",
    {
      method: "POST",
      timeoutMs: 75_000,
      body: JSON.stringify({...input,...("diet" in input ? {diet:input.diet??undefined}:{})}),
    },
    (value) => mealAnalysisSchema.parse(value),
  );
}

export async function saveMealCorrectionRemote(input: {
  description: string;
  fromFoodId?: string;
  toFoodId: string;
}): Promise<boolean> {
  const result = await authed(
    "/api/v1/meals/corrections",
    { method: "POST", body: JSON.stringify(input) },
    (value) => value,
  );
  return result.ok;
}

export async function logMealRemote(input: {
  name: string;
  calories: number;
  proteinGrams: number;
  carbGrams: number;
  fatGrams: number;
  sodiumMg: number;
  portionMultiplier?: number;
  items?: import("@pelican/shared").MealItem[];
}): Promise<boolean> {
  const result = await authed(
    "/api/v1/meals",
    { method: "POST", body: JSON.stringify({...input,...("diet" in input ? {diet:input.diet??undefined}:{})}) },
    (value) => value,
  );
  return result.ok;
}

export async function fetchMealPlanToday(): Promise<MealPlanRecord | null> {
  const result = await authed("/api/v1/meal-plan/today", { timeoutMs: 30_000 }, (value) =>
    mealPlanSchema.parse(value),
  );
  return result.ok ? result.data : null;
}

export async function generateMealPlanRemote(input: {
  goal?: Goal;
  diet?: Diet | null;
}): Promise<MealPlanRecord | null> {
  const result = await authed(
    "/api/v1/meal-plan/generate",
    {
      method: "POST",
      timeoutMs: 30_000,
      body: JSON.stringify({...input,...("diet" in input ? {diet:input.diet??undefined}:{})}),
    },
    (value) => mealPlanSchema.parse(value),
  );
  return result.ok ? result.data : null;
}

export async function swapMealRemote(slot: MealPlanSlot): Promise<MealPlanRecord | null> {
  const result = await authed(
    "/api/v1/meal-plan/swap",
    { method: "POST", timeoutMs: 30_000, body: JSON.stringify({ slot }) },
    (value) => mealPlanSchema.parse(value),
  );
  return result.ok ? result.data : null;
}

export async function fetchBillingMe(): Promise<{
  plan: PlanId | null;
  status: string;
} | null> {
  const result = await authed("/api/v1/billing/me", {}, (value) => value as {
    subscription?: { plan?: PlanId | null; status?: string };
  });
  if (!result.ok) {
    return null;
  }
  return {
    plan: result.data.subscription?.plan ?? null,
    status: result.data.subscription?.status ?? "none",
  };
}

export async function startTrialRemote(plan: PlanId): Promise<boolean> {
  const result = await authed(
    "/api/v1/billing/start-trial",
    { method: "POST", body: JSON.stringify({ plan }) },
    (value) => value,
  );
  return result.ok;
}

export async function createCheckoutRemote(plan: PlanId): Promise<
  | { ok: true; checkoutUrl: string | null; mocked: boolean }
  | { ok: false; message: string; offline: boolean }
> {
  try {
    const session = await readApiSession();
    if (!session?.token) {
      return {
        ok: false,
        offline: false,
        message: "Sign in again before starting checkout.",
      };
    }
    const response = await request("/api/v1/billing/checkout", {
      method: "POST",
      token: session.token,
      body: JSON.stringify({ plan }),
    });
    const payload = (await response.json().catch(() => null)) as {
      checkout_url?: unknown;
      mocked?: unknown;
      error?: unknown;
    } | null;
    if (!response.ok) {
      const message =
        typeof payload?.error === "string" && payload.error.trim()
          ? payload.error.trim()
          : "Checkout could not start. Try another plan, or try again in a moment.";
      return { ok: false, offline: false, message };
    }
    return {
      ok: true,
      checkoutUrl: typeof payload?.checkout_url === "string" ? payload.checkout_url : null,
      mocked: Boolean(payload?.mocked),
    };
  } catch {
    return {
      ok: false,
      offline: true,
      message: "Checkout is unavailable right now. Check your connection and try again.",
    };
  }
}

export async function addConcernToProtocolRemote(input: {
  scanId: string;
  concernType: string;
  track: "natural" | "chemical" | "habits";
}): Promise<boolean> {
  const result = await authed(
    "/api/v1/protocol/from-concern",
    { method: "POST", body: JSON.stringify(input) },
    (value) => value,
  );
  return result.ok;
}

export async function createPortalRemote(): Promise<string | null> {
  const result = await authed(
    "/api/v1/billing/portal",
    { method: "POST", body: JSON.stringify({}) },
    (value) => value as { url?: unknown },
  );
  return result.ok && typeof result.data.url === "string" ? result.data.url : null;
}

export async function fetchDashboard(): Promise<Dashboard | null> {
  try {
    const response = await request("/dashboard");
    if (!response.ok) {
      return null;
    }
    return dashboardSchema.parse(await response.json());
  } catch {
    return null;
  }
}

export async function toggleMilestoneRemote(
  id: string,
): Promise<Dashboard | null> {
  try {
    const response = await request(`/milestones/${id}/toggle`, {
      method: "POST",
    });
    if (!response.ok) {
      return null;
    }
    const payload = (await response.json()) as { dashboard?: unknown };
    return dashboardSchema.parse(payload.dashboard);
  } catch {
    return null;
  }
}

export async function askCoachRemote(input: {
  message: string;
  answers: OnboardingAnswers;
  plan: CustomPlan;
  scan: FaceScanResult | null;
}): Promise<string | null> {
  return sendCoachMessage(input.message);
}
