import { lastFour } from "./phone.ts";
import type { Language } from "./languages.ts";
import type { CallPlan, CallRecord, CallRequest, CallType, FinalStatus, TranscriptLine } from "./types.ts";

type Both = Record<Language, string>;

export const SAMPLE_CONTACT: Both = { hi: "रमेश", en: "Ramesh" };
/** Only used in rehearsals, where nothing can ring. */
export const SAMPLE_PHONE = "+919999999999";

/** How a sample call can end, including every unhappy state. */
export const SCENARIOS = [
  "answered", "partly", "refused", "no_answer", "busy", "dropped", "silent", "failed", "report_failed",
] as const;
export type Scenario = (typeof SCENARIOS)[number];

/** What the sample microphone "hears", and the example chore. */
export const SAMPLE_CHORE: Both = {
  hi: "रसोई का नल टपक रहा है। प्लंबर से पूछो कि शनिवार सुबह आ सकता है क्या, और कितने पैसे लेगा।",
  en: "The kitchen tap is leaking. Ask the plumber if he can come on Saturday morning, and what he will charge.",
};

const OPENING: Record<CallType, (user: string) => Both> = {
  ask_info: (user) => ({
    hi: `नमस्ते, मैं वीर हूँ, एक ऑटोमेटेड असिस्टेंट। ${user} की तरफ़ से एक काम के बारे में पूछना था। क्या अभी बात हो सकती है?`,
    en: `Hello, I am Veer, an automated assistant. I am calling for ${user} to ask about some work. Is this a good time?`,
  }),
  confirm: (user) => ({
    hi: `नमस्ते, मैं वीर हूँ, एक ऑटोमेटेड असिस्टेंट। ${user} की तरफ़ से एक बात पक्की करनी थी। क्या अभी बात हो सकती है?`,
    en: `Hello, I am Veer, an automated assistant. I am calling for ${user} to confirm something. Is this a good time?`,
  }),
  check_done: (user) => ({
    hi: `नमस्ते, मैं वीर हूँ, एक ऑटोमेटेड असिस्टेंट। ${user} की तरफ़ से पूछना था कि काम पूरा हुआ या नहीं। क्या अभी बात हो सकती है?`,
    en: `Hello, I am Veer, an automated assistant. I am calling for ${user} to check if the work is finished. Is this a good time?`,
  }),
};

const GOALS: Record<CallType, Both[]> = {
  ask_info: [
    { hi: "क्या वे यह काम कर सकते हैं", en: "Whether they can do it" },
    { hi: "कब कर सकते हैं", en: "When they can do it" },
    { hi: "कुल कितने पैसे लगेंगे", en: "What it will cost in total" },
  ],
  confirm: [{ hi: "आपकी मंज़ूर की हुई बात पर साफ़ हाँ", en: "A clear yes to the terms you approved" }],
  check_done: [
    { hi: "क्या काम पूरा हो गया", en: "Whether the work is finished" },
    { hi: "अगर नहीं, तो कब तक होगा", en: "If not, when it will be" },
  ],
};

export function samplePlan(request: CallRequest): CallPlan {
  const { callType, callLanguage, reportLanguage } = request;
  const clear = request.chore.trim().split(/\s+/).length >= 3;
  const opening = OPENING[callType](request.userName);
  return {
    callType,
    clear,
    question: clear ? null : {
      hi: "वीर को ठीक-ठीक क्या पूछना या बताना है?",
      en: "What exactly should Veer ask or tell them?",
    }[reportLanguage],
    task: request.chore.trim(),
    goals: GOALS[callType].map((goal) => goal[callLanguage]),
    goalsForUser: GOALS[callType].map((goal) => goal[reportLanguage]),
    openingLine: opening[callLanguage],
    openingLineMeaning: callLanguage === reportLanguage ? null : opening[reportLanguage],
  };
}

interface Story {
  outcome: "done" | "partly" | "not_done";
  headline: Both;
  summary: Both;
  facts: { label: Both; value: Both }[];
  nextStep: Both;
  offer: Both | null;
  lines: [TranscriptLine["who"], Both][];
}

const WHEN: Both = { hi: "समय", en: "When" };
const PRICE: Both = { hi: "पैसे", en: "Price" };
const SLOT: Both = { hi: "शनिवार, सुबह 11 बजे", en: "Saturday, 11 in the morning" };
const FIVE_HUNDRED: Both = { hi: "₹500, सब मिलाकर", en: "₹500 in total" };
const THANKS: Both = { hi: "धन्यवाद। नमस्ते।", en: "Thank you. Goodbye." };

const ANSWERED: Record<CallType, Story> = {
  ask_info: {
    outcome: "done",
    headline: { hi: "रमेश शनिवार सुबह 11 बजे आ सकते हैं", en: "Ramesh can come on Saturday at 11" },
    summary: {
      hi: "रमेश नल ठीक कर सकते हैं और कुल ₹500 लेंगे। वीर ने कुछ भी पक्का नहीं किया है।",
      en: "Ramesh can fix the tap and will charge ₹500 in total. Veer has not agreed to anything yet.",
    },
    facts: [{ label: WHEN, value: SLOT }, { label: PRICE, value: FIVE_HUNDRED }],
    nextStep: { hi: "अगर यह ठीक है, तो वीर से पक्का करवाएँ।", en: "If this suits you, ask Veer to confirm it." },
    offer: { hi: "शनिवार, सुबह 11 बजे, कुल ₹500", en: "Saturday, 11 in the morning, ₹500 in total" },
    lines: [
      ["contact", { hi: "हाँ, बोलिए।", en: "Yes, tell me." }],
      ["agent", { hi: "रसोई का नल टपक रहा है। क्या आप शनिवार सुबह आ सकते हैं?", en: "The kitchen tap is leaking. Can you come on Saturday morning?" }],
      ["contact", { hi: "ग्यारह बजे आ जाऊँगा। पाँच सौ रुपये लगेंगे।", en: "I will come at eleven. It will be five hundred rupees." }],
      ["agent", { hi: "शनिवार सुबह ग्यारह बजे, कुल पाँच सौ रुपये। सही है?", en: "Saturday at eleven, five hundred rupees in total. Is that right?" }],
      ["contact", { hi: "हाँ, पक्का कर दूँ?", en: "Yes, shall I book it?" }],
      ["agent", { hi: "अभी नहीं। मैं यह बता दूँगा, और वे खुद तय करेंगे। धन्यवाद, नमस्ते।", en: "Not yet. I will pass this on, and they will decide. Thank you, goodbye." }],
    ],
  },
  confirm: {
    outcome: "done",
    headline: { hi: "बात पक्की हो गई", en: "It is confirmed" },
    summary: {
      hi: "रमेश ने आपकी मंज़ूर की हुई बात पर साफ़ हाँ कहा।",
      en: "Ramesh clearly said yes to the terms you approved.",
    },
    facts: [{ label: WHEN, value: SLOT }, { label: PRICE, value: FIVE_HUNDRED }],
    nextStep: { hi: "शनिवार सुबह 11 बजे घर पर रहें।", en: "Be at home on Saturday at 11." },
    offer: null,
    lines: [
      ["contact", { hi: "हाँ, बोलिए।", en: "Yes, tell me." }],
      ["agent", { hi: "शनिवार सुबह ग्यारह बजे, कुल पाँच सौ रुपये। क्या यह पक्का है?", en: "Saturday at eleven, five hundred rupees in total. Is that confirmed?" }],
      ["contact", { hi: "हाँ, पक्का है। आ जाऊँगा।", en: "Yes, confirmed. I will be there." }],
      ["agent", THANKS],
    ],
  },
  check_done: {
    outcome: "done",
    headline: { hi: "काम पूरा हो गया", en: "The work is finished" },
    summary: { hi: "रमेश ने बताया कि नल आज सुबह ठीक हो गया।", en: "Ramesh said the tap was fixed this morning." },
    facts: [{ label: WHEN, value: { hi: "आज सुबह", en: "This morning" } }],
    nextStep: { hi: "एक बार नल चलाकर देख लें।", en: "Turn the tap on once to check it." },
    offer: null,
    lines: [
      ["contact", { hi: "हाँ, बोलिए।", en: "Yes, tell me." }],
      ["agent", { hi: "क्या नल का काम पूरा हो गया?", en: "Is the tap finished?" }],
      ["contact", { hi: "हाँ, आज सुबह कर दिया।", en: "Yes, I did it this morning." }],
      ["agent", THANKS],
    ],
  },
};

const PARTLY: Story = {
  outcome: "partly",
  headline: { hi: "रमेश आ सकते हैं, पर पैसे नहीं बताए", en: "Ramesh can come, but gave no price" },
  summary: {
    hi: "वे शनिवार को आ सकते हैं। पैसे वे काम देखकर बताएँगे।",
    en: "He can come on Saturday. He will only give a price after seeing the job.",
  },
  facts: [{ label: WHEN, value: { hi: "शनिवार, समय तय नहीं", en: "Saturday, time not fixed" } }],
  nextStep: { hi: "तय करें कि बिना पैसे जाने बुलाना है या नहीं।", en: "Decide if you want him to come without a price." },
  offer: null,
  lines: [
    ["contact", { hi: "हाँ, शनिवार को आ सकता हूँ।", en: "Yes, I can come on Saturday." }],
    ["agent", { hi: "कुल कितने पैसे लगेंगे?", en: "What will it cost in total?" }],
    ["contact", { hi: "वो तो देखकर ही बताऊँगा।", en: "I can only say after seeing it." }],
    ["agent", { hi: "ठीक है, मैं यह बता दूँगा। धन्यवाद।", en: "All right, I will pass that on. Thank you." }],
  ],
};

const REFUSED: Story = {
  outcome: "not_done",
  headline: { hi: "रमेश ने मना कर दिया", en: "Ramesh said no" },
  summary: { hi: "वे इस हफ़्ते शहर से बाहर हैं और यह काम नहीं ले सकते।", en: "He is out of town this week and can't take the job." },
  facts: [],
  nextStep: { hi: "किसी और को फ़ोन करवाएँ।", en: "Try calling someone else." },
  offer: null,
  lines: [
    ["contact", { hi: "नहीं, मैं इस हफ़्ते बाहर हूँ। नहीं हो पाएगा।", en: "No, I am away this week. I can't do it." }],
    ["agent", { hi: "कोई बात नहीं। आपके समय के लिए धन्यवाद।", en: "No problem. Thank you for your time." }],
  ],
};

export const STATUS: Record<Scenario, FinalStatus> = {
  answered: "ended", partly: "ended", refused: "ended", silent: "ended", report_failed: "ended",
  no_answer: "no_answer", busy: "busy", dropped: "dropped", failed: "failed",
};

export function sampleCall(request: CallRequest, scenario: Scenario, id: string, createdAt: string): CallRecord {
  const { callLanguage: spoken, reportLanguage: read } = request;
  const { phoneNumber, ...saved } = request;
  const line = (who: TranscriptLine["who"], text: Both): TranscriptLine => ({
    who, text: text[spoken], meaning: spoken === read ? null : text[read],
  });
  const opening = line("agent", OPENING[request.callType](request.userName));
  const record: CallRecord = {
    id, createdAt, request: saved, phoneLast4: lastFour(phoneNumber ?? ""), status: STATUS[scenario], real: false, startedAt: null, report: null, lines: [],
  };

  if (scenario === "no_answer" || scenario === "busy" || scenario === "failed") return record;
  if (scenario === "silent") return { ...record, lines: [opening] };

  const story = scenario === "partly" ? PARTLY : scenario === "refused" ? REFUSED : ANSWERED[request.callType];
  const lines = [opening, ...story.lines.map(([who, text]) => line(who, text))];
  if (scenario === "dropped") return { ...record, lines: lines.slice(0, 3) };
  if (scenario === "report_failed") return { ...record, lines };

  return {
    ...record,
    lines,
    report: {
      outcome: story.outcome,
      headline: story.headline[read],
      summary: story.summary[read],
      facts: story.facts.map((fact) => ({ label: fact.label[read], value: fact.value[read] })),
      nextStep: story.nextStep[read],
      offer: story.offer?.[read] ?? null,
    },
  };
}
