import { isLanguage } from "./languages.ts";
import { toIndianMobile } from "./phone.ts";
import type { CallType, PlanInput } from "./types.ts";

export const LIMITS = { chore: 500, name: 60, speech: 2500 } as const;

const CALL_TYPES: readonly string[] = ["ask_info", "confirm", "check_done"] satisfies CallType[];

/** One line of trimmed text, or null when it is empty, too long or not text. */
export function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.replace(/\s+/g, " ").trim();
  return text && text.length <= max ? text : null;
}

export function isId(value: unknown): value is string {
  return typeof value === "string" && /^[\w-]{1,64}$/.test(value);
}

/** Checks what a browser sent. Returns null when anything is wrong. */
export function parsePlanInput(value: unknown): PlanInput | null {
  if (typeof value !== "object" || value === null) return null;
  const input = value as Record<string, unknown>;
  const chore = cleanText(input.chore, LIMITS.chore);
  const userName = cleanText(input.userName, LIMITS.name);
  const contactName = cleanText(input.contactName, LIMITS.name);
  const { callType, callLanguage, reportLanguage } = input;
  const fromCallId = input.fromCallId ?? null;
  if (!chore || !userName || !contactName || !isLanguage(callLanguage) || !isLanguage(reportLanguage)) return null;
  if (typeof callType !== "string" || !CALL_TYPES.includes(callType)) return null;
  if (fromCallId !== null && !isId(fromCallId)) return null;
  if (callType !== "ask_info" && !fromCallId) return null;

  const given = input.phoneNumber ?? null;
  const phoneNumber = typeof given === "string" ? toIndianMobile(given) : null;
  if (given !== null && !phoneNumber) return null;
  if (!phoneNumber && !fromCallId) return null;
  return { callType: callType as CallType, chore, userName, contactName, callLanguage, reportLanguage, phoneNumber, fromCallId };
}
