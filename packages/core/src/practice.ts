import { LANGUAGES } from "./languages.ts";
import { ask, BadReply, DATA_RULE, needList, needText, object, type Model } from "./model.ts";
import { translateLines, writeReport } from "./report.ts";
import { STATUS, type Scenario } from "./sample.ts";
import type { CallPlan, CallRecord, CallRequest, FinalStatus, TranscriptLine } from "./types.ts";

type Line = Pick<TranscriptLine, "who" | "text" | "language">;

const ENDING: Partial<Record<Scenario, string>> = {
  answered: "The contact is helpful and gives a full, specific answer to every goal, inventing realistic times and prices where the goals need them.",
  partly: "The contact answers one goal but can't or won't answer another.",
  refused: "The contact politely says no, and gives a short reason.",
  dropped: "The contact starts to answer.",
};

/** Makes up the rest of a practice call. The result is always labelled as practice. */
async function makeUpLines(model: Model, request: CallRequest, plan: CallPlan, scenario: Scenario): Promise<Line[]> {
  const lines = await ask(model, {
    name: "practice_call",
    system: `Write a short, realistic phone call between Veer, an automated assistant, and a contact in India. ${DATA_RULE}

The opening line has already been said. Continue with the contact's reply, then alternate. Write 5 to 9 short lines, in spoken ${LANGUAGES[request.callLanguage].name}${request.callLanguage === "hi" ? ", in Devanagari" : ""}.
- Veer asks one thing at a time, repeats back any time or price, and says goodbye at the end.
- ${request.approved
      ? "The user has already approved the terms in `approved`. Veer states them himself, asks once if that is all right, and agrees to nothing else." + (scenario === "answered"
        ? " Once the contact says yes, Veer says it is settled, thanks them and says goodbye."
        : " If the contact wants anything different, Veer says the user will be told.")
      : "Veer never agrees to a price, date or booking, and says the user will decide."}
- The contact is the person the request is about. Veer speaks to them directly, as "you", and never mentions them as someone else.
- Veer only shares what is in the request.
- ${ENDING[scenario] ?? ENDING.answered}`,
    data: { opening: plan.openingLine, request: request.chore, goals: plan.goals, approved: request.approved, contactName: request.contactName, userName: request.userName },
    schema: object({ lines: { type: "array", items: object({ speaker: { type: "string", enum: ["contact", "veer"] }, text: { type: "string" } }) } }),
  }, (reply) => {
    const said = needList(reply.lines, "lines").slice(0, 12).map((item): Line => {
      const { speaker, text } = (item ?? {}) as Record<string, unknown>;
      return { who: speaker === "contact" ? "contact" : "agent", text: needText(text, 500, "text") };
    });
    if (!said.some((line) => line.who === "contact")) throw new BadReply("lines: the contact says nothing");
    return said;
  });
  return [{ who: "agent", text: plan.openingLine }, ...(scenario === "dropped" ? lines.slice(0, 2) : lines)];
}

export async function practiceCall(model: Model, request: CallRequest, plan: CallPlan, scenario: Scenario): Promise<{ status: FinalStatus } & Pick<CallRecord, "report" | "lines">> {
  const status = STATUS[scenario];
  if (scenario === "no_answer" || scenario === "busy" || scenario === "failed") return { status, report: null, lines: [] };
  const said = scenario === "silent" ? [{ who: "agent" as const, text: plan.openingLine }] : await makeUpLines(model, request, plan, scenario);
  return { status, ...(await finishCall(model, request, said, status === "ended" && scenario !== "silent" && scenario !== "report_failed")) };
}

/** Turns what was said into what the user sees. A failed report never hides the conversation. */
export async function finishCall(model: Model, request: Omit<CallRequest, "phoneNumber">, said: Line[], report: boolean): Promise<Pick<CallRecord, "report" | "lines">> {
  const [lines, written] = await Promise.all([
    translateLines(model, request, said),
    report ? writeReport(model, request, said).catch(() => null) : null,
  ]);
  return { lines, report: written };
}
