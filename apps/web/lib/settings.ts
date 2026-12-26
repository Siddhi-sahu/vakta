import "server-only";

type Name =
  | "DATABASE_URL" | "BETTER_AUTH_URL" | "BETTER_AUTH_SECRET" | "GOOGLE_CLIENT_ID" | "GOOGLE_CLIENT_SECRET"
  | "SARVAM_API_KEY" | "PHONE_ENCRYPTION_KEY" | "CALL_PASSCODE"
  | "SARVAM_AGENT_API_KEY" | "SARVAM_ORG_ID" | "SARVAM_WORKSPACE_ID" | "SARVAM_APP_ID" | "SARVAM_APP_VERSION" | "SARVAM_CONNECTION_ID" | "SARVAM_AGENT_PHONE";

/** Reads settings from the server's environment, and names every one that is missing. */
export function settings<const T extends Name>(...names: T[]): Record<T, string> {
  const missing = names.filter((name) => !process.env[name]);
  if (missing.length > 0) {
    throw new Error(`Missing settings: ${missing.join(", ")}. Add them to .env, or use npm run rehearse.`);
  }
  return Object.fromEntries(names.map((name) => [name, process.env[name]])) as Record<T, string>;
}
