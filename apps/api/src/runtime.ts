import { prisma } from "@pelican/db";

let cachedMode: "prisma" | "memory" | null = null;

function databaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export async function pingDatabase(): Promise<boolean> {
  if (!databaseConfigured()) {
    return false;
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

export async function storeMode(): Promise<"prisma" | "memory"> {
  if (process.env.PELICAN_STORE === "memory" || !databaseConfigured()) {
    return "memory";
  }
  if (cachedMode) {
    return cachedMode;
  }
  cachedMode = (await pingDatabase()) ? "prisma" : "memory";
  return cachedMode;
}

export function resetStoreModeCache(): void {
  cachedMode = null;
}

export function newId(prefix = "id"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

export function newToken(): string {
  return `plcn_${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
}

export function todayIso(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function dateOnly(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000Z`);
}

export function isoFromDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}
