"use client";

import { LANGUAGES, type Language } from "@vakta/core";
import { useEffect, useRef, useState } from "react";
import { Icon } from "./icons";
import { useLanguage } from "./language";

/** Uses the browser's own voice for now. Phase 2 replaces it with Sarvam's. */
export function Listen({ text, language }: { text: string; language: Language }) {
  const { t } = useLanguage();
  const [state, setState] = useState<"idle" | "playing" | "no-voice">("idle");
  const current = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => () => {
    current.current = null;
    window.speechSynthesis?.cancel();
  }, []);

  function toggle() {
    const synth = window.speechSynthesis;
    if (state === "playing") {
      current.current = null;
      synth.cancel();
      setState("idle");
      return;
    }
    const voices = synth?.getVoices() ?? [];
    const voice = voices.find((v) => v.lang.replace("_", "-") === LANGUAGES[language].tag)
      ?? voices.find((v) => v.lang.startsWith(language));
    if (!synth || !voice) {
      setState("no-voice");
      return;
    }
    const speech = new SpeechSynthesisUtterance(text);
    speech.voice = voice;
    speech.lang = voice.lang;
    speech.rate = 0.9;
    speech.onend = speech.onerror = () => {
      if (current.current === speech) setState("idle");
    };
    current.current = speech;
    synth.cancel();
    synth.speak(speech);
    setState("playing");
  }

  // Some browsers load their voices late, so ask for them before the first tap.
  useEffect(() => void window.speechSynthesis?.getVoices(), []);

  return (
    <div className="listen">
      <button type="button" className="round-button" onClick={toggle}>
        <Icon name={state === "playing" ? "stop" : "speaker"} />
        {state === "playing" ? t.stopListening : t.listen}
      </button>
      <p role="status">{state === "no-voice" && t.noVoice}</p>
    </div>
  );
}
