/** What each user can do in one day. These protect our Sarvam credits, so change them with care. */
export const DAILY_LIMITS = { recording: 5, read_aloud: 10, plan: 5, practice_call: 5, phone_call: 3, wrong_passcode: 10 } as const;
/** What everyone together can do in one day, whoever they are. */
export const SHARED_LIMITS = { phone_call: 15 } as const;
export type LimitedAction = keyof typeof DAILY_LIMITS;

/** Today's date in India, as YYYY-MM-DD. The limits start again at midnight there. */
export function indianDay(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export const KEEP_CALLS_DAYS = 30;
const DAY = 86_400_000;

/** Calls made before this are never shown, and get deleted. */
export const oldestKept = (now = new Date()): Date => new Date(now.getTime() - KEEP_CALLS_DAYS * DAY);
/** Plans that were never approved are only kept for a day. */
export const oldestDraft = (now = new Date()): Date => new Date(now.getTime() - DAY);
