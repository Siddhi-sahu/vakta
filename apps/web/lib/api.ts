"use client";

import {
  lastFour, sampleCall, samplePlan, SAMPLE_CHORE, SAMPLE_CONTACT, SAMPLE_PHONE,
  type CallRecord, type CallRequest, type Language, type PlanInput, type PreparedCall, type Scenario, type SpokenRequest,
} from "@vakta/core";
import { ApiProblem, isProblem } from "./problem";

/** Everything the screens ask for. A rehearsal answers from sample data, without a server. */
export interface Api {
  rehearsal: boolean;
  transcribe(audio: Blob, language: Language): Promise<SpokenRequest>;
  /** Null when the browser's own voice should be used. */
  speak: ((text: string, language: Language) => Promise<Blob>) | null;
  plan(input: PlanInput): Promise<PreparedCall>;
  call(id: string, scenario: Scenario): Promise<CallRecord>;
  /** Rings a real phone. Each plan can only do this once, however often it is sent. */
  dial(id: string, passcode: string): Promise<CallRecord>;
  list(): Promise<CallRecord[]>;
  find(id: string): Promise<CallRecord>;
  remove(id: string): Promise<void>;
}

async function send(path: string, init?: RequestInit): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(path, init);
  } catch {
    throw new ApiProblem("unavailable");
  }
  if (response.ok) return response;
  const { error } = (await response.json().catch(() => ({}))) as { error?: unknown };
  throw new ApiProblem(isProblem(error) ? error : "unavailable");
}

const post = (body: unknown): RequestInit => ({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const read = async <T>(response: Promise<Response>) => (await response).json() as Promise<T>;

export const serverApi: Api = {
  rehearsal: false,
  transcribe: (audio) => read(send("/api/transcribe", {
    method: "POST", headers: { "content-type": audio.type.split(";")[0] || "audio/webm" }, body: audio,
  })),
  speak: async (text, language) => (await send("/api/speak", post({ text, language }))).blob(),
  plan: (input) => read(send("/api/plan", post(input))),
  call: (id, scenario) => read(send("/api/calls", post({ id, scenario }))),
  dial: (id, passcode) => read(send(`/api/calls/${encodeURIComponent(id)}/dial`, post({ passcode }))),
  list: () => read(send("/api/calls")),
  find: (id) => read(send(`/api/calls/${encodeURIComponent(id)}`)),
  remove: async (id) => void (await send(`/api/calls/${encodeURIComponent(id)}`, { method: "DELETE" })),
};

const KEY = "vakta.rehearsal-calls";
const prepared = new Map<string, CallRequest & { phoneLast4: string }>();

function saved(): CallRecord[] {
  try {
    const calls: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(calls) ? (calls as CallRecord[]) : [];
  } catch {
    return [];
  }
}

function save(calls: CallRecord[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(calls.slice(0, 50)));
  } catch {
    // Storage can be full or blocked. A rehearsal still works without its history.
  }
}

async function find(id: string): Promise<CallRecord> {
  const call = saved().find((item) => item.id === id);
  if (!call) throw new ApiProblem("not_found");
  return call;
}

export const rehearsalApi: Api = {
  rehearsal: true,
  transcribe: async (_audio, language) => ({
    chore: SAMPLE_CHORE[language], contactName: SAMPLE_CONTACT[language], phoneNumber: SAMPLE_PHONE, badNumber: false, callLanguage: null,
  }),
  speak: null,
  async plan({ fromCallId, ...input }) {
    const earlier = fromCallId ? await find(fromCallId) : null;
    const approved = input.callType === "confirm" ? earlier?.report?.offer ?? null : null;
    const full: CallRequest = { ...input, approved, route: "phone" };
    const phoneLast4 = input.phoneNumber ? lastFour(input.phoneNumber) : earlier?.phoneLast4 ?? "";
    const id = crypto.randomUUID();
    prepared.set(id, { ...full, phoneLast4 });
    const { phoneNumber: _hidden, ...request } = full;
    void _hidden;
    return { id, request, phoneLast4, practiceOnly: true, plan: samplePlan(full) };
  },
  async call(id, scenario) {
    const request = prepared.get(id);
    if (!request) throw new ApiProblem("not_found");
    const { phoneLast4, ...rest } = request;
    const call = { ...sampleCall(rest, scenario, id, new Date().toISOString()), phoneLast4 };
    save([call, ...saved()]);
    return call;
  },
  dial: async () => {
    throw new ApiProblem("invalid");
  },
  list: async () => saved(),
  find,
  remove: async (id) => save(saved().filter((call) => call.id !== id)),
};
