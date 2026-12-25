"use client";

import { LANGUAGES } from "@vakta/core";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { deleteCall, useCalls } from "@/lib/calls";
import { Icon } from "./icons";
import { useLanguage } from "./language";
import { describe, Result } from "./result";
import { Screen, Title } from "./shell";

export function History() {
  const { t, language } = useLanguage();
  const calls = useCalls();
  if (!calls) return null;
  const date = new Intl.DateTimeFormat(LANGUAGES[language].tag, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

  return (
    <Screen board={<><Title>{t.historyTitle}</Title><p className="lead">{calls.length ? t.historyNote : t.historyEmpty}</p></>}>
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
                    <span><b>{title}</b><span className="hint">{call.request.contactName}, {date.format(new Date(call.createdAt))}</span></span>
                  </Link>
                  <button type="button" aria-label={`${t.remove}: ${title}`} onClick={() => window.confirm(t.removeConfirm) && deleteCall(call.id)}><Icon name="trash" /></button>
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
  const calls = useCalls();
  if (!calls) return null;
  const call = calls.find((item) => item.id === id);
  if (!call) {
    return <Screen board={<Title>{t.notFound}</Title>}><Link className="secondary" href="/history">{t.back}</Link></Screen>;
  }
  return <Result call={call} onNext={(next) => router.push(`/new?from=${id}${next ? `&next=${next}` : ""}`)} />;
}
