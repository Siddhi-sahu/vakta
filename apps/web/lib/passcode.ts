import "server-only";
import { ApiProblem } from "./problem";
import { sameText } from "./secret-text";
import { settings } from "./settings";
import { giveBack, take } from "./usage";

/** Counts the try first, so many guesses at the same moment can't get past the limit. */
export async function checkPasscode(userId: string, given: string): Promise<void> {
  const { CALL_PASSCODE } = settings("CALL_PASSCODE");
  if (!(await take(userId, "wrong_passcode"))) throw new ApiProblem("locked");
  if (!sameText(given, CALL_PASSCODE.trim())) throw new ApiProblem("wrong_passcode");
  await giveBack(userId, "wrong_passcode");
}
