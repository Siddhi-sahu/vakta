"use client";

import { isRunning, LANGUAGES, type CallRecord, type CallType } from "@vakta/core";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Problem } from "@/lib/problem";
import { ProblemNote, problemOf, useApi } from "./api";
import { Icon } from "./icons";
import { useLanguage } from "./language";
import { LiveCall } from "./live-call";
import { describe, Result } from "./result";
import { Loading, Screen, Title } from "./shell";
import { useLoaded } from "./use-loaded";

export function History() {
  const { t } = useLanguage();
  const api = useApi();
  const loaded = useLoaded(api.list, "calls");
  if (loaded.state === "ready") return <CallList initial={loaded.value} />;
  return <Screen board={<Title>{t.historyTitle}</Title>}>{loaded.state === "problem" ? <ProblemNote problem={loaded.problem} /> : <Loading />}</Screen>;
}

function CallList({ initial }: { initial: CallRecord[] }) {
  const { t, language } = useLanguage();
  const api = useApi();
  const [calls, setCalls] = useState(initial);
  const [problem, setProblem] = useState<Problem | null>(null);

  async function remove(id: string) {
    if (!window.confirm(t.removeConfirm)) return;
    setProblem(null);
    try {
      await api.remove(id);
      setCalls((now) => now.filter((call) => call.id !== id));
    } catch (error) {
      setProblem(problemOf(error));
    }
  }

  const date = new Intl.DateTimeFormat(LANGUAGES[language].tag, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

  return (
    <Screen board={<><Title>{t.historyTitle}</Title><p className="lead">{calls.length === 0 ? t.historyEmpty : api.rehearsal ? t.historySample : t.historyNote}</p></>}>
      {problem && <ProblemNote problem={problem} />}
      {calls.length === 0
        ? <Link className="primary" href="/new"><Icon name="plus" />{t.newCall}</Link>
        : (
          <ul className="history">
            {calls.map((call) => {
              const { icon, title } = describe(call, t);
              return (
                <li key={call.id}>
                  <Link href={`/history/${call.id}`}>
                    <Icon name={icon} />
                    <span><b>{title}</b><span className="hint">{!call.real && !api.rehearsal && `${t.practiceMark}: `}{call.request.contactName}, {date.format(new Date(call.createdAt))}</span></span>
                  </Link>
                  {!isRunning(call.status) && <button type="button" aria-label={`${t.remove}: ${title}`} onClick={() => remove(call.id)}><Icon name="trash" /></button>}
                </li>
              );
            })}
          </ul>
        )}
    </Screen>
  );
}

export function PastCall({ id }: { id: string }) {
  const { t } = useLanguage();
  const router = useRouter();
  const api = useApi();
  const loaded = useLoaded(() => api.find(id), id);
  if (loaded.state === "loading") return <Loading />;
  if (loaded.state === "problem") {
    return <Screen board={<Title>{t.problem[loaded.problem]}</Title>}><Link className="secondary" href="/history">{t.back}</Link></Screen>;
  }
  return <Watched initial={loaded.value} onNext={(next) => router.push(`/new?from=${id}${next ? `&next=${next}` : ""}`)} />;
}

/** Shows a call in progress until it ends, then its result. */
function Watched({ initial, onNext }: { initial: CallRecord; onNext: (next?: CallType) => void }) {
  const [call, setCall] = useState(initial);
  return isRunning(call.status) ? <LiveCall initial={call} onDone={setCall} /> : <Result call={call} focus={call !== initial} onNext={onNext} />;
}
