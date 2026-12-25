"use client";

import { LANGUAGES, type Language } from "@vakta/core";
import { useEffect, useRef, useState } from "react";
import { DAILY_LIMITS } from "@/lib/limits";
import type { Problem } from "@/lib/problem";
import { problemOf, useApi } from "./api";
import { Icon } from "./icons";
import { useLanguage } from "./language";

type State = "idle" | "loading" | "playing" | "no-voice" | Problem;

export function Listen({ text, language }: { text: string; language: Language }) {
  const { t } = useLanguage();
  const api = useApi();
  const [state, setState] = useState<State>("idle");
  /** Kept, so listening again uses none of the daily limit. */
  const audio = useRef<{ text: string; player: HTMLAudioElement } | null>(null);
  /** Goes up whenever sound is stopped, so late replies are ignored. */
  const turn = useRef(0);

  function silence() {
    turn.current++;
    audio.current?.player.pause();
    window.speechSynthesis?.cancel();
  }

  useEffect(() => {
    // Some browsers load their voices late, so ask for them before the first tap.
    window.speechSynthesis?.getVoices();
    return () => {
      silence();
      if (audio.current) URL.revokeObjectURL(audio.current.player.src);
    };
  }, []);

  async function play() {
    silence();
    const mine = turn.current;
    const finish = (next: State) => turn.current === mine && setState(next);
    if (!api.speak) {
      const voice = window.speechSynthesis?.getVoices().find((item) => item.lang.startsWith(language));
      if (!voice) return finish("no-voice");
      const speech = new SpeechSynthesisUtterance(text);
      Object.assign(speech, { voice, lang: LANGUAGES[language].tag, onend: () => finish("idle"), onerror: () => finish("idle") });
      window.speechSynthesis.speak(speech);
      return finish("playing");
    }
    try {
      if (audio.current?.text !== text) {
        setState("loading");
        const url = URL.createObjectURL(await api.speak(text, language));
        if (turn.current !== mine) return URL.revokeObjectURL(url);
        if (audio.current) URL.revokeObjectURL(audio.current.player.src);
        audio.current = { text, player: new Audio(url) };
      }
      const { player } = audio.current;
      player.currentTime = 0;
      player.onended = () => finish("idle");
      await player.play();
      finish("playing");
    } catch (error) {
      finish(problemOf(error));
    }
  }

  const busy = state === "playing" || state === "loading";
  const quiet = busy || state === "idle";
  return (
    <div className="listen">
      <button type="button" className="round-button" aria-busy={state === "loading"} onClick={busy ? () => { silence(); setState("idle"); } : play}>
        <Icon name={busy ? "stop" : "speaker"} />
        {state === "loading" ? t.loadingVoice : state === "playing" ? t.stopListening : t.listen}
      </button>
      <p role="status">{quiet ? "" : state === "no-voice" ? t.noVoice : state === "limit" ? t.limits.read_aloud(DAILY_LIMITS.read_aloud) : t.problem[state]}</p>
    </div>
  );
}
