"use server";

import { isLanguage } from "@vakta/core";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth";
import { isRehearsal } from "@/lib/rehearse";

export async function signIn() {
  if (isRehearsal()) redirect("/new");
  let url: string | undefined;
  try {
    ({ url } = await getAuth().api.signInSocial({
      body: { provider: "google", callbackURL: "/new", errorCallbackURL: "/?error=sign-in" },
      headers: await headers(),
    }));
  } catch (error) {
    console.error("Google sign-in could not start:", error instanceof Error ? error.message : "unknown error");
  }
  redirect(url ?? "/?error=sign-in");
}

export async function signOut() {
  if (!isRehearsal()) await getAuth().api.signOut({ headers: await headers() });
  redirect("/");
}

export async function setLanguage(language: string) {
  if (!isLanguage(language)) return;
  (await cookies()).set("language", language, { maxAge: 31_536_000, sameSite: "lax", path: "/" });
}
