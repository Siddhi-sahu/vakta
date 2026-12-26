import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "./auth";
import { isRehearsal } from "./rehearse";

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
}

export async function getUser(): Promise<CurrentUser | null> {
  const requestHeaders = await headers();
  if (isRehearsal()) return { id: "rehearsal", name: "Asha", email: "asha@example.com" };
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  return session ? { id: session.user.id, name: session.user.name, email: session.user.email } : null;
}

/** Call this at the top of every private page. */
export async function requireUser(): Promise<CurrentUser> {
  return (await getUser()) ?? redirect("/");
}
