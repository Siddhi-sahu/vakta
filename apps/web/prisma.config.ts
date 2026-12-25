import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

const envFile = new URL("../../.env", import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Migrations need a direct connection. Neon's pooled address only adds "-pooler" to the host.
  datasource: { url: (process.env.DATABASE_URL ?? "").replace("-pooler.", ".") },
});
