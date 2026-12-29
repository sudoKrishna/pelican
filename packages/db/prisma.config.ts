import { config } from "dotenv";
import { defineConfig } from "prisma/config";

config({ path: "../../.env.local" });
config({ path: "../../.env" });
config();

const migrationUrl =
  process.env.DIRECT_URL ??
  process.env.DATABASE_URL ??
  "postgresql://postgres:postgres@localhost:5432/pelican";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Prisma CLI (migrate deploy / migrate dev) needs a direct, unpooled URL.
    url: migrationUrl,
  },
});
