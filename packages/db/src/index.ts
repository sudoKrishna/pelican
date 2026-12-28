import { config } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "./generated/prisma/client.js";

config({ path: "../../.env" });
config();

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

function createPrismaClient(): PrismaClient {
  const connectionString =
    process.env.DATABASE_URL ??
    "postgresql://postgres:postgres@localhost:5432/pelican";
  const adapter = new PrismaPg({ connectionString });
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
} from "./generated/prisma/client.js";
