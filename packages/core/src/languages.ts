/** The languages of our screens, and the ones a call can start in. This file is the only list of languages. */
export const LANGUAGES = {
  hi: { name: "Hindi", ownName: "हिन्दी", tag: "hi-IN" },
  en: { name: "English", ownName: "English", tag: "en-IN" },
} as const;

export type Language = keyof typeof LANGUAGES;

export const LANGUAGE_CODES = Object.keys(LANGUAGES) as Language[];

export function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && Object.hasOwn(LANGUAGES, value);
}

/** Every language Veer can switch to on a real call, by Sarvam's name for it, with the tag browsers use. */
export const SPOKEN_LANGUAGES: Record<string, string> = {
  Hindi: "hi-IN", English: "en-IN", Bengali: "bn-IN", Gujarati: "gu-IN", Kannada: "kn-IN", Malayalam: "ml-IN",
  Marathi: "mr-IN", Odia: "or-IN", Punjabi: "pa-IN", Tamil: "ta-IN", Telugu: "te-IN",
};

/** Scripts that only one of those languages uses. Hindi and Marathi share theirs, so it isn't here. */
const SCRIPTS: [RegExp, string][] = [
  [/\p{Script=Bengali}/u, "Bengali"], [/\p{Script=Gurmukhi}/u, "Punjabi"], [/\p{Script=Gujarati}/u, "Gujarati"], [/\p{Script=Oriya}/u, "Odia"],
  [/\p{Script=Tamil}/u, "Tamil"], [/\p{Script=Telugu}/u, "Telugu"], [/\p{Script=Kannada}/u, "Kannada"], [/\p{Script=Malayalam}/u, "Malayalam"],
];

/** Sarvam names the language of Veer's lines, but on live calls it marked the other person's as "UNKNOWN". This fills those in. */
export function nameLanguages<T extends { text: string; language?: string | null }>(lines: T[]): T[] {
  const given = lines.map(({ language }) => (language && Object.hasOwn(SPOKEN_LANGUAGES, language) ? language : null));
  return lines.map((line, index) => {
    const script = SCRIPTS.find(([pattern]) => pattern.test(line.text))?.[1];
    const latin = /[a-z]/i.test(line.text) && !/\p{Script=Devanagari}/u.test(line.text) ? "English" : null;
    // Veer answers in the language he just heard, so his next line is the best clue.
    const near = given.slice(index + 1).find(Boolean) ?? given.slice(0, index).findLast(Boolean) ?? null;
    return { ...line, language: script ?? given[index] ?? latin ?? near };
  });
}
