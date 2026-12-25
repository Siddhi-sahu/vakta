import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { settings } from "./settings";

function connect() {
  const url = new URL(settings("DATABASE_URL").DATABASE_URL);
  // Always check the server's certificate. Asking for it by name also avoids a warning from pg.
  if (url.searchParams.get("sslmode") === "require") url.searchParams.set("sslmode", "verify-full");
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url.href }) });
}

// Created on first use, so builds and rehearsals need no settings. Kept across dev reloads.
const store = globalThis as unknown as { vaktaDb?: PrismaClient };

export const getDb = (): PrismaClient => (store.vaktaDb ??= connect());
