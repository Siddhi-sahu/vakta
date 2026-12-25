"use client";

import { LANGUAGE_CODES, LANGUAGES, type Language } from "@vakta/core";
import { createContext, useContext, useState, useTransition, type ReactNode } from "react";
import { setLanguage as saveLanguage } from "@/app/actions";
import { COPY, type Copy } from "@/lib/copy";

const Context = createContext<{ language: Language; choose: (language: Language) => void } | null>(null);

export function LanguageProvider({ initial, children }: { initial: Language; children: ReactNode }) {
  const [language, setLanguage] = useState(initial);
  const [, startTransition] = useTransition();
  const choose = (next: Language) => {
    setLanguage(next);
    document.documentElement.lang = LANGUAGES[next].tag;
    startTransition(() => saveLanguage(next));
  };
  return <Context value={{ language, choose }}>{children}</Context>;
}

export function useLanguage(): { language: Language; choose: (language: Language) => void; t: Copy } {
  const value = useContext(Context);
  if (!value) throw new Error("useLanguage needs a LanguageProvider above it.");
  return { ...value, t: COPY[value.language] };
}

export function LanguageSwitch() {
  const { language, choose, t } = useLanguage();
  return (
    <div className="switch" role="group" aria-label={t.language}>
      {LANGUAGE_CODES.map((code) => (
        <button key={code} type="button" lang={LANGUAGES[code].tag} aria-pressed={code === language} onClick={() => choose(code)}>
          {LANGUAGES[code].ownName}
        </button>
      ))}
    </div>
  );
}
