"use client";

import { isRunning, LANGUAGES, SPOKEN_LANGUAGES, type CallRecord, type CallType } from "@vakta/core";
import type { ReactNode } from "react";
import { useApi } from "./api";
import { Icon, type IconName } from "./icons";
import { useLanguage } from "./language";
import { Listen } from "./listen";
import { Terms } from "./chore-form";
import { Screen, Title } from "./shell";

const OUTCOME_ICON = { done: "check", partly: "half", not_done: "cross" } satisfies Record<string, IconName>;

export function describe(call: CallRecord, t: ReturnType<typeof useLanguage>["t"]) {
  if (call.report) {
    const { outcome, headline, summary } = call.report;
    return {
      icon: outcome ? OUTCOME_ICON[outcome] : "alert" as IconName,
      label: outcome ? t.outcome[outcome] : t.notJudged, title: headline, help: summary,
    };
  }
  if (isRunning(call.status)) return { icon: "phone" as IconName, label: null, title: t.realRinging(call.request.contactName), help: t.realHint };
  const silent = call.status === "ended" && !call.lines.some((line) => line.who === "contact");
  return { icon: "alert" as IconName, label: null, ...(silent ? t.silent : t.unhappy[call.status]) };
}

/** `onNext` gets the type of follow-up call, or nothing to prepare the same call again. */
export function Result({ call, focus = false, busy = false, problem, onNext }: {
  call: CallRecord; focus?: boolean; busy?: boolean; problem?: ReactNode; onNext: (next?: CallType) => void;
}) {
  const { t } = useLanguage();
  const { rehearsal } = useApi();
  const { report, request } = call;
  const { icon, label, title, help } = describe(call, t);
  const aloud = [title, help, report?.offer && t.notBooked, report && `${t.nextStep}: ${report.nextStep}`].filter(Boolean).join(". ");
  const canCheckLater = request.callType === "confirm" && report?.outcome === "done";

  return (
    <Screen board={<>
      <p className={`outcome ${report?.outcome ?? "problem"}`}><Icon name={icon} size={36} />{label}</p>
      <Title focus={focus}>{title}</Title>
      <p className="lead">{help}</p>
      {!call.real && !rehearsal && <p className="practice-mark">{t.practice}</p>}
      <Listen text={aloud} language={request.reportLanguage} />
    </>}>
      {problem}
      {report?.offer && <><Terms label={t.offerTitle}>{report.offer}</Terms><p>{t.notBooked}</p></>}
      {report && report.facts.length > 0 && <>
        <h2>{t.agreed}</h2>
        <dl>{report.facts.map((fact) => <div key={fact.label + fact.value}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}</dl>
      </>}
      {report && <><h2>{t.nextStep}</h2><p>{report.nextStep}</p></>}
      <div className="actions">
        {report?.offer && <button className="primary" type="button" disabled={busy} onClick={() => onNext("confirm")}><Icon name="check" />{busy ? t.preparing : t.confirmOffer}</button>}
        {canCheckLater && <button className="primary" type="button" disabled={busy} onClick={() => onNext("check_done")}><Icon name="clock" />{busy ? t.preparing : t.checkDone}</button>}
        {!report && <button className="primary" type="button" onClick={() => onNext()}><Icon name="phone" />{t.callAgain}</button>}
        {/* A plain link, so the form starts empty. */}
        <a className="secondary" href="/new"><Icon name="plus" />{t.anotherCall}</a>
      </div>
      <h2>{t.transcript}</h2>
      {call.lines.length === 0 ? <p className="hint">{t.noTranscript}</p> : (
        <ol className="transcript">
          {call.lines.map((line, index) => (
            <li key={index} className={line.who}>
              <b>{line.who === "agent" ? t.veer : request.contactName}</b>
              <p lang={(line.language && SPOKEN_LANGUAGES[line.language]) || LANGUAGES[request.callLanguage].tag}>{line.text}</p>
              {line.meaning && <p className="hint" lang={LANGUAGES[request.reportLanguage].tag}>{line.meaning}</p>}
            </li>
          ))}
        </ol>
      )}
    </Screen>
  );
}
