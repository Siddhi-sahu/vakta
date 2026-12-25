"use client";

import { SAMPLE_CHORE } from "@vakta/core";
import { useEffect, useRef, useState } from "react";
import { Icon } from "./icons";
import { useLanguage } from "./language";

/** Sarvam's quick speech to text takes up to 30 seconds. */
const LIMIT = 30;
type State = "idle" | "waiting" | "recording" | "done" | "limit" | "blocked" | "missing";

export function Mic({ onText }: { onText: (text: string) => void }) {
  const { t, language } = useLanguage();
  const [state, setState] = useState<State>("idle");
  const [left, setLeft] = useState(LIMIT);
  const recorder = useRef<MediaRecorder | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      release(recorder.current);
    };
  }, []);

  function finish(reason: "done" | "limit") {
    release(recorder.current);
    recorder.current = null;
    setState(reason);
    // Phase 2 sends the recording to our server here. For now it is thrown away.
    onText(SAMPLE_CHORE[language]);
  }

  useEffect(() => {
    if (state !== "recording") return;
    const timer = setTimeout(() => (left <= 1 ? finish("limit") : setLeft(left - 1)), 1000);
    return () => clearTimeout(timer);
  });

  async function start() {
    if (!navigator.mediaDevices || typeof MediaRecorder === "undefined") return setState("missing");
    setState("waiting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const next = new MediaRecorder(stream);
      if (!mounted.current) return release(next);
      recorder.current = next;
      next.start();
      setLeft(LIMIT);
      setState("recording");
    } catch (error) {
      if (!mounted.current) return;
      setState(error instanceof DOMException && error.name === "NotAllowedError" ? "blocked" : "missing");
    }
  }

  const recording = state === "recording";
  const message = {
    idle: "", waiting: t.micWaiting, recording: "", done: t.micDone, limit: t.micLimit,
    blocked: t.micBlocked, missing: t.micMissing,
  }[state];

  return (
    <div className="mic">
      <button type="button" className={recording ? "mic-button recording" : "mic-button"} disabled={state === "waiting"} onClick={recording ? () => finish("done") : start}>
        <span className="mic-disc"><Icon name={recording ? "stop" : "mic"} size={56} /></span>
        {recording ? t.stop : t.speak}
      </button>
      {recording && <p className="mic-time" role="timer">{t.micSeconds(left)}</p>}
      <p role="status">{message}</p>
    </div>
  );
}

function release(recorder: MediaRecorder | null) {
  if (!recorder) return;
  if (recorder.state !== "inactive") recorder.stop();
  recorder.stream.getTracks().forEach((track) => track.stop());
}
