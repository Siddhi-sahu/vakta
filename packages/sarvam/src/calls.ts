// The only code that can ring a phone. API: https://docs.sarvam.ai/openapi/voice-agents.json

const BASE = "https://apps.sarvam.ai/api";

export interface CallerConfig {
  apiKey: string;
  orgId: string;
  workspaceId: string;
  appId: string;
  appVersion: number;
  connectionId: string;
  agentPhone: string;
}

export interface OutgoingCall {
  /** In +91 format. */
  phoneNumber: string;
  openingLine: string;
  /** Sarvam's name for the language, such as "Hindi". */
  startLanguage: string;
  variables: Record<string, string>;
}

/** `refused` means no phone rang. `unsure` means it may have, so never send the call again. */
export type Placed = { result: "placed"; attemptId: string } | { result: "refused"; status: number } | { result: "unsure" };

export interface Attempt {
  attemptId: string;
  interactionId: string | null;
  /** `connected`, `busy`, `no_answer` or `failed`. Null while it isn't known. */
  connection: string | null;
  endedBy: string | null;
  endedAt: Date | null;
  messageCount: number | null;
}

export interface SpokenMessage {
  who: "agent" | "contact";
  text: string;
  /** Sarvam's name for the language, such as "Tamil". */
  language: string | null;
}

export interface Caller {
  placeCall(call: OutgoingCall): Promise<Placed>;
  /** Finds a call by its ID. Without one, takes the first call to that number since `since`. */
  findAttempt(wanted: { attemptId: string | null; phoneNumber: string; since: Date }): Promise<Attempt | null>;
  getTranscript(interactionId: string): Promise<SpokenMessage[]>;
}

const text = (value: unknown): string | null => (typeof value === "string" && value ? value : null);
/** Sarvam sends times in UTC without saying so. */
const time = (value: unknown): Date | null => {
  const given = text(value);
  if (!given) return null;
  const date = new Date(/(Z|[+-]\d\d:?\d\d)$/.test(given) ? given : `${given}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
};

export function createCaller(config: CallerConfig, fetcher: typeof fetch = fetch): Caller {
  const headers = { "X-API-Key": config.apiKey };
  const analytics = `${BASE}/analytics/v1/${config.orgId}/${config.workspaceId}/${config.appId}`;

  /** Errors never include the address or reply, because both can hold phone numbers. */
  async function read(path: string, what: string): Promise<Record<string, unknown>> {
    const response = await fetcher(analytics + path, { headers, cache: "no-store", signal: AbortSignal.timeout(15_000) }).catch(() => null);
    if (!response?.ok) throw new Error(`Sarvam ${what} ${response ? `returned ${response.status}` : "could not be reached"}`);
    const reply: unknown = await response.json().catch(() => null);
    if (typeof reply !== "object" || reply === null) throw new Error(`Sarvam ${what} sent an unreadable reply`);
    return reply as Record<string, unknown>;
  }

  return {
    // One request, with no retry of any kind. A second one could ring the person twice.
    async placeCall(call) {
      let response: Response;
      try {
        response = await fetcher(`${BASE}/outbounds/v1/orgs/${config.orgId}/workspaces/${config.workspaceId}/outbounds`, {
          method: "POST",
          redirect: "error",
          headers: { ...headers, "content-type": "application/json" },
          body: JSON.stringify({
            app_config: {
              app_id: config.appId,
              app_version: config.appVersion,
              connection_config: { connection_id: config.connectionId, agent_phone_number: config.agentPhone },
              agent_variables: call.variables,
              app_overrides: { initial_bot_message: call.openingLine, initial_language_name: call.startLanguage },
            },
            user_config: { user_phone_number: call.phoneNumber },
          }),
          signal: AbortSignal.timeout(30_000),
        });
      } catch {
        return { result: "unsure" };
      }
      if (response.status >= 400 && response.status < 500 && response.status !== 408) return { result: "refused", status: response.status };
      if (!response.ok) return { result: "unsure" };
      const reply = (await response.json().catch(() => null)) as { attempt_id?: unknown } | null;
      const attemptId = text(reply?.attempt_id);
      return attemptId ? { result: "placed", attemptId } : { result: "unsure" };
    },

    async findAttempt({ attemptId, phoneNumber, since }) {
      const query = new URLSearchParams({
        start_datetime: new Date(since.getTime() - 5_000).toISOString(),
        // Sarvam keeps each answer for 60 seconds. A new end time every check gets a fresh one.
        end_datetime: new Date(Date.now() + 60_000).toISOString(),
        sort_by: "attempted_at", sort_order: "asc", limit: "1000",
      });
      const { items } = await read(`/attempts?${query}`, "attempts");
      if (!Array.isArray(items)) throw new Error("Sarvam attempts sent no list");
      const digits = (value: unknown) => String(value ?? "").replace(/\D/g, "").slice(-10);
      const found = (items as Record<string, unknown>[]).find((item) =>
        attemptId ? item.attempt_id === attemptId : text(item.attempt_id) && digits(item.user_contact) === digits(phoneNumber));
      if (!found) return null;
      return {
        attemptId: String(found.attempt_id), interactionId: text(found.interaction_id),
        connection: text(found.connectivity_status), endedBy: text(found.ended_by), endedAt: time(found.end_datetime),
        messageCount: typeof found.num_messages === "number" ? found.num_messages : null,
      };
    },

    async getTranscript(interactionId) {
      const { messages } = await read(`/transcripts/${interactionId.split("/").map(encodeURIComponent).join("/")}`, "transcript");
      if (!Array.isArray(messages)) throw new Error("Sarvam transcript sent no messages");
      return (messages as Record<string, unknown>[]).flatMap((message): SpokenMessage[] => {
        const said = text(message.content)?.replace(/\s+/g, " ").trim();
        if (!said || (message.role !== "assistant" && message.role !== "user")) return [];
        return [{ who: message.role === "user" ? "contact" : "agent", text: said, language: text(message.language_name) }];
      });
    },
  };
}
