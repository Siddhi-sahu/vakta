/** The only list of languages. Add new ones here. */
export const LANGUAGES = {
  hi: { name: "Hindi", ownName: "हिन्दी", tag: "hi-IN" },
  en: { name: "English", ownName: "English", tag: "en-IN" },
} as const;

export type Language = keyof typeof LANGUAGES;

export const LANGUAGE_CODES = Object.keys(LANGUAGES) as Language[];

export function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && Object.hasOwn(LANGUAGES, value);
}
