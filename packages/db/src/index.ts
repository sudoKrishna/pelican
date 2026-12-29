import { config } from "dotenv";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "./generated/prisma/client.js";

config({ path: "../../.env.local" });
config({ path: "../../.env" });
config();

const LOCAL_DATABASE_URL =
  "postgresql://postgres:postgres@localhost:5432/pelican";
const CONNECT_TIMEOUT_MS = 10_000;

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

function connectionHostname(connectionString: string): string | null {
  try {
    return new URL(connectionString).hostname;
  } catch {
    return null;
  }
}

function isNeonConnectionString(connectionString: string): boolean {
  const hostname = connectionHostname(connectionString);
  return hostname !== null && hostname.endsWith(".neon.tech");
}

function runtimeDatabaseUrl(): string {
  return process.env.DATABASE_URL ?? LOCAL_DATABASE_URL;
}

function createAdapter(connectionString: string) {
  if (isNeonConnectionString(connectionString)) {
    return new PrismaNeon({
      connectionString,
      connectionTimeoutMillis: CONNECT_TIMEOUT_MS,
    });
  }

  const hostname = connectionHostname(connectionString);
  const sslRequired =
    connectionString.includes("sslmode=require") ||
    connectionString.includes("sslmode=verify-full") ||
    (hostname !== null && hostname.endsWith(".neon.tech"));

  return new PrismaPg({
    connectionString,
    connectionTimeoutMillis: CONNECT_TIMEOUT_MS,
    ...(sslRequired ? { ssl: { rejectUnauthorized: true } } : {}),
  });
}

function createPrismaClient(): PrismaClient {
  const adapter = createAdapter(runtimeDatabaseUrl());
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export { PrismaClient, Prisma };
export type {
  Milestone,
  DailyStreak,
  MilestoneStatus,
  UserProfile,
  FaceScan,
  ProtocolItem,
  ProtocolCompletion,
  DrillSession,
  DailyDebloatLog,
  MealLog,
  CoachMessage,
  MealPlan,
  Subscription,
  ProcessedWebhook,
} from "./generated/prisma/client.js";
