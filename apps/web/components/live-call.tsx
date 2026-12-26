"use client";

import { isRunning, type CallRecord } from "@vakta/core";
import { useEffect, useRef, useState } from "react";
import { ProblemNote, problemOf, useApi } from "./api";
import { Icon } from "./icons";
import { useLanguage } from "./language";
import { Title } from "./shell";

const FAST = 10_000;
const SLOW = 20_000;

/** Watches a real call. It only ever asks how the call is going, and never starts one. */
export function LiveCall({ initial, onDone }: { initial: CallRecord; onDone: (call: CallRecord) => void }) {
  const { t } = useLanguage();
  const api = useApi();
  const [call, setCall] = useState(initial);
  const [trouble, setTrouble] = useState<"slow" | "signed_out" | "not_found" | null>(null);
  const [seconds, setSeconds] = useState(0);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    const started = Date.parse(initial.startedAt ?? initial.createdAt);
    const tick = () => setSeconds(Math.max(0, Math.floor((Date.now() - started) / 1000)));
    const clock = setInterval(tick, 1000);
    let timer: ReturnType<typeof setTimeout>;
    let watching = true;

    async function check() {
      try {
        const now = await api.find(initial.id);
        if (!watching) return;
        // The server stops looking after 10 minutes, so this always ends.
        if (!isRunning(now.status)) return done.current(now);
        setCall(now);
        setTrouble(null);
      } catch (error) {
        if (!watching) return;
        const problem = problemOf(error);
        if (problem === "signed_out" || problem === "not_found") return setTrouble(problem);
        setTrouble("slow");
      }
      wait();
    }
    const wait = () => {
      timer = setTimeout(check, Date.now() - started > 120_000 ? SLOW : FAST);
    };
    wait();
    return () => {
      watching = false;
      clearInterval(clock);
      clearTimeout(timer);
    };
  }, [api, initial]);

  const name = call.request.contactName;
  const connected = call.status === "connected";
  return (
    <section className={connected ? "board glow calling connected" : "board glow calling"}>
      <div className="board-inner">
        <span className="handset"><Icon name="phone" size={88} /></span>
        <Title focus>{connected ? t.realConnected(name) : t.realRinging(name)}</Title>
        <p role="timer" aria-label={t.timeSoFar}>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</p>
        <p role="status">{trouble === "slow" ? t.slowCheck : t.realHint}</p>
        {trouble && trouble !== "slow" && <ProblemNote problem={trouble} />}
      </div>
    </section>
  );
}
