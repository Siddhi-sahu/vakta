"use client";

import type { SpokenRequest } from "@vakta/core";
import { useEffect, useRef, useState } from "react";
import { DAILY_LIMITS } from "@/lib/limits";
import type { Problem } from "@/lib/problem";
import { problemOf, useApi } from "./api";
import { Icon } from "./icons";
import { useLanguage } from "./language";

/** Sarvam's quick speech to text takes up to 30 seconds. Stopping a little early keeps every recording inside that. */
const LIMIT = 28;
type State = "idle" | "waiting" | "recording" | "writing" | "done" | "stopped" | "blocked" | "missing" | Problem;

export function Mic({ onSpoken }: { onSpoken: (spoken: SpokenRequest) => string }) {
  const { t, language } = useLanguage();
  const api = useApi();
  const [state, setState] = useState<State>("idle");
  /** What to do next, once the form has been filled. */
  const [next, setNext] = useState("");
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

  async function finish(reason: "done" | "stopped") {
    const current = recorder.current;
    if (!current) return;
    recorder.current = null;
    setState("writing");
    try {
      const spoken = await api.transcribe(await stop(current), language);
      if (!mounted.current) return;
      setNext(onSpoken(spoken));
      setState(reason);
    } catch (error) {
      if (mounted.current) setState(problemOf(error));
    }
  }

  useEffect(() => {
    if (state !== "recording") return;
    const timer = setTimeout(() => (left <= 1 ? void finish("stopped") : setLeft(left - 1)), 1000);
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

  function message(): string {
    switch (state) {
      case "idle": case "recording": return "";
      case "waiting": return t.micWaiting;
      case "writing": return t.micWriting;
      case "done": return api.rehearsal ? `${t.micSample} ${next}` : next;
      case "stopped": return `${t.micLimit} ${next}`;
      case "blocked": return t.micBlocked;
      case "missing": return t.micMissing;
      case "limit": return t.limits.recording(DAILY_LIMITS.recording);
      default: return t.problem[state];
    }
  }

  const recording = state === "recording";
  return (
    <div className="mic">
      <button type="button" className={recording ? "mic-button recording" : "mic-button"} disabled={state === "waiting" || state === "writing"} onClick={recording ? () => void finish("done") : start}>
        <span className="mic-disc"><Icon name={recording ? "stop" : "mic"} size={56} /></span>
        {recording ? t.stop : t.speak}
      </button>
      {recording && <p className="mic-time" role="timer">{t.micSeconds(left)}</p>}
      {state === "idle" && <p className="hint">{t.micHint}</p>}
      <p role="status">{message()}</p>
    </div>
  );
}

/** Stops recording and returns the sound. */
function stop(recorder: MediaRecorder): Promise<Blob> {
  return new Promise((resolve) => {
    const parts: Blob[] = [];
    recorder.ondataavailable = (event) => parts.push(event.data);
    recorder.onstop = () => resolve(new Blob(parts, { type: recorder.mimeType }));
    release(recorder);
  });
}

function release(recorder: MediaRecorder | null) {
  if (!recorder) return;
  if (recorder.state !== "inactive") recorder.stop();
  recorder.stream.getTracks().forEach((track) => track.stop());
}
