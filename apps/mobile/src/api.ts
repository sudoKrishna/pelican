import {
  dashboardSchema,
  type CustomPlan,
  type Dashboard,
  type FaceScanResult,
  type OnboardingAnswers,
} from "@pelican/shared";

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:4000";

async function request(path: string, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2500);

  try {
    return await fetch(`${API_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });
  } finally {
    clearTimeout(timeout);
  }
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
  if (!process.env.EXPO_PUBLIC_API_URL) {
    return null;
  }
  try {
    const response = await request("/coach", {
      method: "POST",
      body: JSON.stringify(input),
    });
    if (!response.ok) {
      return null;
    }
    const payload = (await response.json()) as { reply?: unknown };
    return typeof payload.reply === "string" ? payload.reply : null;
  } catch {
    return null;
  }
}
