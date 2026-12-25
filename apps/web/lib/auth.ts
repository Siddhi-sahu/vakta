import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { PrismaClient } from "@/generated/prisma/client";

function setting(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing. Add it to .env, or use npm run rehearse.`);
  return value;
}

function createAuth() {
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: setting("DATABASE_URL") }),
  });
  return betterAuth({
    baseURL: setting("BETTER_AUTH_URL"),
    secret: setting("BETTER_AUTH_SECRET"),
    database: prismaAdapter(prisma, { provider: "postgresql" }),
    socialProviders: {
      google: {
        clientId: setting("GOOGLE_CLIENT_ID"),
        clientSecret: setting("GOOGLE_CLIENT_SECRET"),
        prompt: "select_account",
      },
    },
    plugins: [nextCookies()],
  });
}

// Created on first use, so builds and rehearsals need no settings. Kept across dev reloads.
const store = globalThis as unknown as { vaktaAuth?: ReturnType<typeof createAuth> };

export function getAuth() {
  return (store.vaktaAuth ??= createAuth());
}
