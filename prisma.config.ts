import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "node --import tsx prisma/seed.ts",
  },
  datasource: {
    url: env("DATABASE_URL") || process.env.DATABASE_URL || "postgresql://sky:sky_local_dev@localhost:54329/sky_printing?schema=public",
  },
});
