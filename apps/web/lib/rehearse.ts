/** Rehearsals skip the real sign-in, so they must never run in production. */
export function isRehearsal(env: Record<string, string | undefined> = process.env): boolean {
  if (env.VAKTA_REHEARSE !== "1") return false;
  if (env.NODE_ENV === "production") {
    throw new Error("VAKTA_REHEARSE skips sign-in, so it can't be used in production.");
  }
  return true;
}
