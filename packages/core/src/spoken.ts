import { cleanText, LIMITS } from "./input.ts";
import { isLanguage, LANGUAGES, type Language } from "./languages.ts";
import { ask, BadReply, DATA_RULE, needText, object, type Model } from "./model.ts";
import { toIndianMobile } from "./phone.ts";

/** What we could take from one spoken message. Anything the user didn't say is null. */
export interface SpokenRequest {
  chore: string | null;
  contactName: string | null;
  /** In +91 format. */
  phoneNumber: string | null;
  /** True when we heard a number that isn't one Indian mobile number, such as one with a digit missing. */
  badNumber: boolean;
  callLanguage: Language | null;
}

/** Single digits as people say them. Speech to text usually writes digits, but sometimes it writes these words. */
const DIGITS = [
  "zero oh ज़ीरो जीरो शून्य सिफ़र सिफर", "one वन एक", "two टू दो", "three थ्री तीन", "four फोर फ़ोर चार",
  "five फाइव फ़ाइव पाँच पांच", "six सिक्स छह छः छे छ", "seven सेवन सात", "eight एट आठ", "nine नाइन नौ",
].map((words) => words.normalize("NFC").split(" "));
const TIMES: Record<string, number> = { double: 2, डबल: 2, triple: 3, ट्रिपल: 3 };
const DIGIT = `(?:\\d|(?:${DIGITS.flat().join("|")})(?![\\p{L}\\p{M}]))`;
const TIME = `(?:(?:${Object.keys(TIMES).join("|")})[\\s-]+)?`;
const RUN = new RegExp(`(?<![\\p{L}\\p{M}\\d])${TIME}${DIGIT}(?:[\\s,-]*${TIME}${DIGIT}){4,}`, "giu");

/** Writes a run of spoken digits as numbers: "double nine eight" becomes "998". */
function writeDigits(run: string): string {
  let times = 1;
  return (run.match(/\d|[\p{L}\p{M}]+/gu) ?? []).map((word) => {
    const more = TIMES[word.toLowerCase()];
    if (more) {
      times = more;
      return "";
    }
    const digit = /\d/.test(word) ? word : String(DIGITS.findIndex((words) => words.includes(word.toLowerCase())));
    const written = digit.repeat(times);
    times = 1;
    return written;
  }).join("");
}

/** Takes the phone number out of a message. Plain code does this, so no model can make up or change a digit. */
export function takeNumber(message: string): { phoneNumber: string | null; badNumber: boolean; rest: string } {
  const text = message.normalize("NFC").replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x0966)).replace(RUN, (run) => {
    const digits = writeDigits(run);
    return digits.length >= 7 ? digits : run;
  });
  const heard: string[] = [];
  // Seven digits or more, so times and prices stay in the message.
  const rest = text.replace(/\+?\d(?:[\s()-]*\d){6,}/g, (found) => {
    heard.push(found);
    return " … ";
  }).replace(/\s+/g, " ").trim();
  const numbers = new Set(heard.map((number) => toIndianMobile(number)));
  const [only] = numbers;
  const phoneNumber = numbers.size === 1 ? only ?? null : null;
  return { phoneNumber, badNumber: heard.length > 0 && !phoneNumber, rest };
}

const SYSTEM = `A user spoke a request for an assistant that makes phone calls for them. Sort the request into parts. ${DATA_RULE}

- chore: what the assistant must ask or tell the person, in the user's own language and words. Keep every date, time, price and detail. Leave out the request to phone someone, which language to speak, and anything about their phone number. Use an empty string if they didn't say what the call is about.
- contactName: the name of the person to call, without "ji" or "जी". If they gave no name, use the person's role, such as "Plumber" or "मकान मालिक". Use an empty string if they gave neither.
- callLanguage: "hi" or "en" only if the user says which language to speak on the call. Otherwise "none".
Never add anything the user didn't say. "…" marks where a phone number was.

Examples:
"Call Ramesh on … and ask if he can fix the tap on Saturday" -> chore "Ask if he can fix the tap on Saturday", contactName "Ramesh"
"मेरे मकान मालिक सुरेश जी को बता दो कि गीज़र ख़राब है। उनका नंबर … है।" -> chore "मकान मालिक को बता दो कि गीज़र ख़राब है", contactName "सुरेश"
"उनका नंबर … है" -> chore "", contactName ""`;

const hindi = (text: string) => /\p{Script=Devanagari}/u.test(text);

/** Fills in the form from one spoken message. If the model fails, the user still gets their words and the number. */
export async function sortSpoken(model: Model, message: string): Promise<SpokenRequest> {
  const { rest, ...number } = takeNumber(message);
  const words = cleanText(rest.replace(/…/g, " "), 5000)?.slice(0, LIMITS.chore) ?? null;
  const optional = (value: unknown, max: number, name: string) => (typeof value === "string" && !value.trim() ? null : needText(value, max, name));
  try {
    return await ask(model, {
      name: "spoken_request",
      system: SYSTEM,
      data: { request: rest },
      schema: object({ chore: { type: "string" }, contactName: { type: "string" }, callLanguage: { type: "string", enum: [...Object.keys(LANGUAGES), "none"] } }),
    }, (reply) => {
      const chore = optional(reply.chore, LIMITS.chore, "chore")?.replace(/\s*…\s*/g, " ").trim() || null;
      // "Talk to him in Hindi" sometimes made the model translate the message too.
      if (chore && hindi(chore) !== hindi(rest)) throw new BadReply("chore: changed language");
      return {
        ...number, chore,
        contactName: optional(reply.contactName, LIMITS.name, "contactName"),
        callLanguage: isLanguage(reply.callLanguage) ? reply.callLanguage : null,
      };
    });
  } catch {
    return { ...number, chore: words, contactName: null, callLanguage: null };
  }
}
