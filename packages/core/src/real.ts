import { cleanText } from "./input.ts";
import type { CallPlan, CallRequest, CallStatus, FinalStatus } from "./types.ts";

/** What Veer is told about a real call. The names must match docs/agent-instructions.md. */
export function agentVariables(request: Omit<CallRequest, "phoneNumber">, plan: CallPlan): Record<string, string> {
  return {
    call_type: request.callType,
    user_name: request.userName,
    contact_name: request.contactName,
    chore: request.chore,
    details: plan.goals.join("; "),
    approved: (request.callType === "confirm" && request.approved) || "none",
  };
}

const MINUTE = 60_000;
/** After this long without an answer from Sarvam, we stop looking. Calls last 3 minutes at most. */
export const GIVE_UP_AFTER = 10 * MINUTE;
/** The transcript appears a few seconds after the call. After this long, there isn't one. */
const TRANSCRIPT_WAIT = MINUTE;

interface Seen {
  connection: string | null;
  endedBy: string | null;
  endedAt: Date | null;
  messageCount: number | null;
}

/** Works out where a real call stands. `messages` is how many lines of the transcript we have. */
export function readProgress(seen: Seen | null, messages: number, startedAt: Date, now = new Date()): CallStatus {
  const expired = now.getTime() - startedAt.getTime() > GIVE_UP_AFTER;
  const waiting: FinalStatus | "ringing" = expired ? "unsure" : "ringing";
  if (!seen) return waiting;
  if (seen.connection === "busy" || seen.connection === "no_answer" || seen.connection === "failed") return seen.connection;
  if (seen.connection !== "connected") return waiting;
  if (!seen.endedAt) return expired ? "unsure" : "connected";
  if (seen.endedBy === "VOICEMAIL") return "no_answer";
  const complete = messages > 0 && messages >= (seen.messageCount ?? 0);
  return complete || now.getTime() - seen.endedAt.getTime() > TRANSCRIPT_WAIT ? "ended" : "connected";
}

/** Nobody gets a robot call at night. India has one time zone. */
export const CALL_HOURS = { from: 9, to: 21 } as const;

export function isCallTime(now = new Date()): boolean {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", hourCycle: "h23" }).format(now));
  return hour >= CALL_HOURS.from && hour < CALL_HOURS.to;
}

/** Keeps a transcript to a size we can save and translate. */
export function tidyLines<T extends { text: string }>(lines: T[]): T[] {
  return lines.slice(0, 120).flatMap((line) => {
    const text = cleanText(line.text.slice(0, 1000), 1000);
    return text ? [{ ...line, text }] : [];
  });
}

export const isRunning = (status: CallStatus): status is "ringing" | "connected" => status === "ringing" || status === "connected";
