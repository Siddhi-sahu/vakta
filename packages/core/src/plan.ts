import { LANGUAGES, type Language } from "./languages.ts";
import { ask, BadReply, DATA_RULE, needList, needText, object, type Model } from "./model.ts";
import type { CallPlan, CallRequest } from "./types.ts";

/** Our own words, so a call can never start without saying it is automated. The model only fills in the topic. */
// The Hindi topic stands alone, because "के बारे में" would change the form of the words before it.
const OPENING: Record<Language, (user: string, topic: string) => string> = {
  hi: (user, topic) => `नमस्ते, मैं वीर हूँ, एक ऑटोमेटेड असिस्टेंट। ${user} की तरफ़ से बात करनी थी। विषय है: ${topic}। क्या अभी बात हो सकती है?`,
  en: (user, topic) => `Hello, I am Veer, an automated assistant. I am calling for ${user} about ${topic}. Is this a good time?`,
};

const KIND = {
  ask_info: "Get information or an answer, or pass on a message. Nothing gets booked or agreed.",
  confirm: "Get a clear yes to the terms in `approved`. Nothing else may be agreed.",
  check_done: "Find out if the work or request has been completed, and if not, when it will be.",
};

const SYSTEM = `You prepare phone calls that an assistant makes for a user. ${DATA_RULE}

Return:
- clear: true if the assistant would know what to ask or tell the other person. Most requests are clear. Missing dates, prices, addresses or reasons do NOT make a request unclear, because the assistant can ask on the call. It is false only when there is no hint of what the call is about.
- question: one short question to the user when clear is false. Otherwise an empty string.
- topicForCall and topicForUser: the thing the call is about, as a noun phrase of 1 to 6 words. Name the thing itself, not the person called. No verbs, no "about", no "के बारे में", and no "my" or "मेरा", because the assistant is speaking for someone else. It is always the job or thing in the request, never "confirmation", "पुष्टि", "approval" or "status", even when the call confirms or checks something.
- goals: 1 to 4 short things the call must find out or pass on, taken only from the request. Write each one twice, as forCall and forUser, with the same meaning.

Examples of topics:
"Ask the plumber when he can fix my tap" -> "a tap repair" or "नल की मरम्मत"
"Tell the landlord the fridge is broken" -> "a broken fridge" or "ख़राब फ़्रिज"
"दर्ज़ी से पूछो मेरा कुर्ता तैयार है क्या" -> "a kurta being stitched" or "सिलाई के लिए दिया कुर्ता"

Examples of clear:
"plumber se pucho kal aa sakta hai" -> true
"मकान मालिक को बताओ कि गीज़र खराब है" -> true
"Ask the tailor if my suit is ready" -> true
"call him" -> false
"plumber" -> false`;

/** Leaves only the noun phrase, because our own sentence already says "about". */
function topic(value: unknown): string {
  return needText(value, 80, "topic")
    .replace(/[.।?!]+$/, "")
    .replace(/^about\s+/i, "")
    .replace(/\s+(के बारे में|के विषय में|के लिए)$/, "")
    .trim();
}

export async function planCall(model: Model, request: CallRequest): Promise<CallPlan> {
  const { callType, callLanguage, reportLanguage } = request;
  return ask(model, {
    name: "call_plan",
    system: `${SYSTEM}

Write question, topicForUser and every forUser in ${LANGUAGES[reportLanguage].name}. Write topicForCall and every forCall in ${LANGUAGES[callLanguage].name}. Write Hindi in Devanagari, in simple everyday words.
Kind of call: ${KIND[callType]}`,
    data: { request: request.chore, approved: request.approved, personCalled: request.contactName },
    schema: object({
      clear: { type: "boolean" }, question: { type: "string" },
      topicForCall: { type: "string" }, topicForUser: { type: "string" },
      goals: { type: "array", items: object({ forCall: { type: "string" }, forUser: { type: "string" } }) },
    }),
  }, (reply) => {
    const empty = { callType, task: request.chore, goals: [], goalsForUser: [], openingLine: "", openingLineMeaning: null };
    if (typeof reply.clear !== "boolean") throw new BadReply("clear: missing");
    // A follow-up has already been one clear call.
    if (!reply.clear && callType === "ask_info") {
      return { ...empty, clear: false, question: needText(reply.question, 300, "question") };
    }
    const goals = needList(reply.goals, "goals").slice(0, 4).map((item) => {
      const { forCall, forUser } = (item ?? {}) as Record<string, unknown>;
      return { forCall: needText(forCall, 200, "forCall"), forUser: needText(forUser, 200, "forUser") };
    });
    const seen = new Set<string>();
    const distinct = goals.filter((goal) => !seen.has(goal.forCall) && seen.add(goal.forCall));
    if (goals.length === 0) throw new BadReply("goals: empty");
    return {
      ...empty, clear: true, question: null,
      goals: distinct.map((goal) => goal.forCall),
      goalsForUser: distinct.map((goal) => (callLanguage === reportLanguage ? goal.forCall : goal.forUser)),
      openingLine: OPENING[callLanguage](request.userName, topic(reply.topicForCall)),
      openingLineMeaning: callLanguage === reportLanguage
        ? null
        : OPENING[reportLanguage](request.userName, topic(reply.topicForUser)),
    };
  });
}
