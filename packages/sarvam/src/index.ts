// The only code that talks to Sarvam's model APIs. Docs: https://docs.sarvam.ai/llms.txt

export * from "./calls.ts";

const BASE = "https://api.sarvam.ai";

/** Voices from Sarvam's best practices page, by language tag. */
const VOICES: Record<string, string> = {
  "hi-IN": "simran_enhi_customer",
  "en-IN": "simran_en_customer",
};

/** Messages never include the key, or anything the user said. */
export class SarvamError extends Error {
  readonly status: number | null;
  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = "SarvamError";
    this.status = status;
  }
}

export interface JsonRequest {
  name: string;
  system: string;
  /** Sent as JSON, so it reads as data and not as instructions. */
  data: unknown;
  schema: Record<string, unknown>;
}

export interface Sarvam {
  transcribe(audio: Blob): Promise<string>;
  /** Returns MP3 audio. */
  speak(text: string, languageTag: string): Promise<Uint8Array<ArrayBuffer>>;
  completeJson(request: JsonRequest): Promise<unknown>;
  /** Picks one option, or throws. */
  decide(state: unknown, question: string, options: Record<string, string>): Promise<string>;
}

export function createSarvam(apiKey: string, fetcher: typeof fetch = fetch): Sarvam {
  async function post(path: string, body: BodyInit, seconds: number, json = true): Promise<Record<string, unknown>> {
    let response: Response;
    try {
      response = await fetcher(BASE + path, {
        method: "POST",
        headers: { "api-subscription-key": apiKey, ...(json && { "content-type": "application/json" }) },
        body,
        signal: AbortSignal.timeout(seconds * 1000),
      });
    } catch (error) {
      const timedOut = error instanceof DOMException && error.name === "TimeoutError";
      throw new SarvamError(`${path} ${timedOut ? "timed out" : "could not be reached"}`);
    }
    if (!response.ok) throw new SarvamError(`${path} returned ${response.status}`, response.status);
    const reply: unknown = await response.json().catch(() => null);
    if (typeof reply !== "object" || reply === null) throw new SarvamError(`${path} sent an unreadable reply`);
    return reply as Record<string, unknown>;
  }

  return {
    async transcribe(audio) {
      const form = new FormData();
      form.set("file", audio, "recording");
      form.set("model", "saaras:v4");
      form.set("language_code", "unknown");
      const reply = await post("/speech-to-text", form, 20, false);
      if (typeof reply.transcript !== "string") throw new SarvamError("/speech-to-text sent no transcript");
      return reply.transcript.trim();
    },

    async speak(text, languageTag) {
      const reply = await post("/text-to-speech", JSON.stringify({
        text, language_code: languageTag, model: "bulbul:v4-flash", speaker: VOICES[languageTag],
        output_audio_codec: "mp3", enable_preprocessing: true, pace: 0.95,
      }), 30);
      const audio: unknown = Array.isArray(reply.audios) ? reply.audios[0] : null;
      if (typeof audio !== "string") throw new SarvamError("/text-to-speech sent no audio");
      return Uint8Array.from(atob(audio), (character) => character.charCodeAt(0));
    },

    async completeJson({ name, system, data, schema }) {
      const reply = await post("/v2/chat/completions", JSON.stringify({
        model: "sarvam-105b",
        // With "low", replies in this format filled up with blank lines and were cut off (26 Dec 2026).
        reasoning_effort: "none",
        temperature: 0.2,
        max_tokens: 3000,
        response_format: { type: "json_schema", json_schema: { name, strict: true, schema } },
        messages: [{ role: "system", content: system }, { role: "user", content: JSON.stringify(data) }],
      }), 30);
      const choice = (reply.choices as { finish_reason?: string; message?: { content?: string } }[] | undefined)?.[0];
      if (choice?.finish_reason !== "stop") throw new SarvamError("The chat reply was cut off");
      try {
        return JSON.parse(choice.message?.content ?? "") as unknown;
      } catch {
        throw new SarvamError("The chat reply was not JSON");
      }
    },

    async decide(state, question, options) {
      const reply = await post("/v2/systemone", JSON.stringify({
        model: "sarvam-prism", state,
        questions: { answer: { type: "choice", instructions: question, criteria: options } },
      }), 15);
      const choice = (reply.answers as { answer?: { choice?: string } } | undefined)?.answer?.choice;
      if (!choice || !Object.hasOwn(options, choice)) throw new SarvamError("/v2/systemone sent no choice");
      return choice;
    },
  };
}
