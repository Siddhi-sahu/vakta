import type { Language } from "./languages.ts";

/** Must match `call_type` in docs/agent-instructions.md. */
export type CallType = "ask_info" | "confirm" | "check_done";

export interface CallRequest {
  callType: CallType;
  chore: string;
  /** The exact terms the user approved. Only set when callType is `confirm`. */
  approved: string | null;
  userName: string;
  contactName: string;
  /** Spoken on the call. */
  callLanguage: Language;
  /** Used for the check and result screens. */
  reportLanguage: Language;
  route: "phone" | "browser";
  /** In +91 format. Phone calls only. */
  phoneNumber: string | null;
}

export interface CallPlan {
  callType: CallType;
  /** False when the chore is too vague to call about. `question` then says what to ask the user. */
  clear: boolean;
  question: string | null;
  task: string;
  /** In the call language. */
  goals: string[];
  /** The same goals in the user's language. */
  goalsForUser: string[];
  openingLine: string;
  /** The opening line in the user's language, or null when it is the same language. */
  openingLineMeaning: string | null;
}

export type CallStatus =
  | "ringing"
  | "connected"
  | "ended"
  | "no_answer"
  | "busy"
  | "dropped"
  | "failed"
  /** We couldn't find out if the phone rang. */
  | "unsure";

export type FinalStatus = Exclude<CallStatus, "ringing" | "connected">;

export interface TranscriptLine {
  who: "agent" | "contact";
  text: string;
  /** The line in the user's language, or null when it is the same language. */
  meaning: string | null;
  /** Sarvam's name for the language spoken. Only real calls have it, because Veer can switch language on those. */
  language?: string | null;
}

export interface CallReport {
  /** Null when the call could not be judged. */
  outcome: "done" | "partly" | "not_done" | null;
  headline: string;
  summary: string;
  facts: { label: string; value: string }[];
  nextStep: string;
  /** Terms the other person offered, which the user can approve in a `confirm` call. */
  offer: string | null;
}

/** A request as the browser sees it, without the phone number. */
export type PublicRequest = Omit<CallRequest, "phoneNumber">;

/** One call that was started. Only the end of the phone number is included. */
export interface CallRecord {
  id: string;
  createdAt: string;
  request: PublicRequest;
  phoneLast4: string;
  /** `ringing` and `connected` only happen on real calls. */
  status: CallStatus;
  /** False for a practice call, where Sarvam 105B plays the other person. */
  real: boolean;
  /** When a real call was sent to Sarvam. */
  startedAt: string | null;
  /** Null when nobody answered, or when the report could not be written. */
  report: CallReport | null;
  lines: TranscriptLine[];
}

/** What the browser sends to prepare a call. */
export interface PlanInput {
  callType: CallType;
  chore: string;
  userName: string;
  contactName: string;
  callLanguage: Language;
  reportLanguage: Language;
  /** Null when following up a past call, to use its saved number. */
  phoneNumber: string | null;
  /** The call being followed up. `confirm` and `check_done` always need one. */
  fromCallId: string | null;
}

/** A plan the server has saved. Approving it uses the id, so the browser can't change what was approved. */
export interface PreparedCall {
  id: string;
  request: PublicRequest;
  phoneLast4: string;
  /** True when it follows up a practice call. Made-up terms must never reach a real person. */
  practiceOnly: boolean;
  plan: CallPlan;
}
