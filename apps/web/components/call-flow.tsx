"use client";

import {
  CALL_HOURS, isRunning, LANGUAGES, maskPhone, SCENARIOS, showPhone,
  type CallRecord, type CallType, type PlanInput, type PreparedCall, type Scenario,
} from "@vakta/core";
import { useState } from "react";
import { DAILY_LIMITS } from "@/lib/limits";
import type { Problem } from "@/lib/problem";
import { ProblemNote, problemOf, useApi } from "./api";
import { ChoreForm, Terms, type Draft } from "./chore-form";
import { Icon } from "./icons";
import { useLanguage } from "./language";
import { Listen } from "./listen";
import { Result } from "./result";
import { LiveCall } from "./live-call";
import { Loading, Screen, Title } from "./shell";
import { useLoaded } from "./use-loaded";

type Step =
  | { name: "chore"; question: string | null }
  | { name: "check"; call: PreparedCall }
  | { name: "call"; call: PreparedCall; connected: boolean }
  | { name: "live"; call: CallRecord }
  | { name: "result"; call: CallRecord };

/** `from` and `next` arrive when a past call is followed up. */
export function NewCall({ userName, from, next }: { userName: string; from?: string; next?: string }) {
  return from
    ? <FollowUp id={from} next={next} />
    : <Flow initial={{
        callType: "ask_info", chore: "", userName, contactName: "", callLanguage: "hi", reportLanguage: "hi",
        phoneNumber: null, fromCallId: null, approved: null, phoneLast4: null,
      }} />;
}

function FollowUp({ id, next }: { id: string; next?: string }) {
  const api = useApi();
  const loaded = useLoaded(() => api.find(id), id);
  if (loaded.state === "loading") return <Loading />;
  if (loaded.state === "problem") return <ProblemNote problem={loaded.problem} />;
  return <Flow initial={followUp(loaded.value, next)} />;
}

function followUp(call: CallRecord, next?: string): Draft {
  const { chore, userName, contactName, callLanguage, reportLanguage } = call.request;
  const offer = call.report?.offer ?? null;
  const callType: CallType = next === "confirm" && offer ? "confirm" : next === "check_done" ? "check_done" : "ask_info";
  return {
    callType, chore, userName, contactName, callLanguage, reportLanguage,
    phoneNumber: null, fromCallId: call.id, approved: callType === "confirm" ? offer : null, phoneLast4: call.phoneLast4,
  };
}

const NEVER_CONNECTS: Scenario[] = ["no_answer", "busy", "failed"];
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function Flow({ initial }: { initial: Draft }) {
  const { t } = useLanguage();
  const api = useApi();
  const [draft, setDraft] = useState(initial);
  const [step, setStep] = useState<Step>({ name: "chore", question: null });
  const [moved, setMoved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);

  function go(next: Step) {
    setMoved(true);
    setProblem(null);
    setStep(next);
  }

  async function prepare(next: Draft) {
    if (busy) return;
    setDraft(next);
    setBusy(true);
    setProblem(null);
    const { approved: _approved, phoneLast4: _phoneLast4, ...input } = next;
    void [_approved, _phoneLast4]; // The server looks these up itself.
    try {
      const call = await api.plan(input satisfies PlanInput);
      go(call.plan.clear ? { name: "check", call } : { name: "chore", question: call.plan.question });
    } catch (error) {
      setProblem(problemOf(error));
    } finally {
      setBusy(false);
    }
  }

  async function approve(call: PreparedCall, scenario: Scenario) {
    go({ name: "call", call, connected: false });
    // Practice calls finish in a second or two, so give each stage time to be seen.
    const rings = NEVER_CONNECTS.includes(scenario) ? wait(3000) : wait(2000).then(() => {
      setStep((now) => (now.name === "call" ? { ...now, connected: true } : now));
      return wait(2500);
    });
    try {
      const [record] = await Promise.all([api.call(call.id, scenario), rings]);
      go({ name: "result", call: record });
    } catch (error) {
      go({ name: "check", call });
      setProblem(problemOf(error));
    }
  }

  async function dial(call: PreparedCall, passcode: string) {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    const show = (record: CallRecord) => go(isRunning(record.status) ? { name: "live", call: record } : { name: "result", call: record });
    try {
      show(await api.dial(call.id, passcode));
    } catch (error) {
      const code = problemOf(error);
      // The answer may have been lost after the phone started ringing, so look before saying it failed.
      const started = code === "unavailable" ? await api.find(call.id).catch(() => null) : null;
      if (started) show(started);
      else setProblem(code);
    } finally {
      setBusy(false);
    }
  }

  switch (step.name) {
    case "chore":
      return (
        <ChoreForm initial={draft} question={step.question} focus={moved && !step.question} busy={busy} onReady={prepare}
          problem={problem && <ProblemNote problem={problem} limit={t.limits.plan(DAILY_LIMITS.plan)} />} />
      );
    case "check":
      return (
        <Check call={step.call} phoneNumber={draft.phoneNumber} onEdit={() => go({ name: "chore", question: null })} onApprove={(scenario) => approve(step.call, scenario)}
          onDial={(passcode) => dial(step.call, passcode)} busy={busy} problem={problem} onKind={() => setProblem(null)} />
      );
    case "call":
      return <Calling name={step.call.request.contactName} connected={step.connected} />;
    case "live":
      return <LiveCall initial={step.call} onDone={(call) => go({ name: "result", call })} />;
    case "result":
      return (
        <Result call={step.call} focus busy={busy}
          problem={problem && <ProblemNote problem={problem} limit={t.limits.plan(DAILY_LIMITS.plan)} />}
          onNext={(next) => {
            const draft = followUp(step.call, next);
            if (next) return void prepare(draft);
            setDraft(draft);
            go({ name: "chore", question: null });
          }} />
      );
  }
}

function Check({ call, phoneNumber, problem, busy, onApprove, onDial, onKind, onEdit }: {
  call: PreparedCall; phoneNumber: string | null; problem: Problem | null; busy: boolean;
  onApprove: (scenario: Scenario) => void; onDial: (passcode: string) => void; onKind: () => void; onEdit: () => void;
}) {
  const { t } = useLanguage();
  const { rehearsal } = useApi();
  const { plan, request } = call;
  const [scenario, setScenario] = useState<Scenario>("answered");
  const [real, setReal] = useState(false);
  const [passcode, setPasscode] = useState("");
  const kind = real ? "phone_call" : "practice_call";
  const heading = plan.callType === "confirm" ? t.willConfirm : t.willSettle;
  const aloud = [
    // Read digit by digit, so a wrong number can be heard before anyone is called.
    phoneNumber && t.numberAloud(request.contactName, phoneNumber.slice(3).split("").join(" ")),
    plan.openingLineMeaning ?? plan.openingLine, `${heading}:`, `${(request.approved ? [request.approved] : plan.goalsForUser).join(", ")}.`,
    t.promise[plan.callType],
  ].filter(Boolean).join(" ");

  return (
    <Screen board={<>
      <Title focus>{t.checkTitle}</Title>
      <blockquote lang={LANGUAGES[request.callLanguage].tag}>{plan.openingLine}</blockquote>
      {plan.openingLineMeaning && <p className="meaning"><b>{t.meaning}:</b> {plan.openingLineMeaning}</p>}
      <Listen text={aloud} language={request.reportLanguage} />
    </>}>
      {problem && <ProblemNote problem={problem} limit={t.limits[kind](DAILY_LIMITS[kind])} />}
      <p className="callee"><Icon name="phone" /><span>{t.calling} <b>{request.contactName}</b><br />{phoneNumber ? showPhone(phoneNumber) : maskPhone(call.phoneLast4)}</span></p>
      <p className="task">{plan.task}</p>
      <h2>{heading}</h2>
      {request.approved
        ? <Terms label={t.approvedTerms}>{request.approved}</Terms>
        : <ul className="goals">{plan.goalsForUser.map((goal) => <li key={goal}><Icon name="check" size={20} />{goal}</li>)}</ul>}
      <p>{t.promise[plan.callType]}</p>
      <p className="hint">{t.recorded}</p>
      <form className="sample-choice" onSubmit={(event) => {
        event.preventDefault();
        if (busy) return;
        if (real) onDial(passcode);
        else onApprove(scenario);
      }}>
        {!rehearsal && (call.practiceOnly ? <p className="hint">{t.practiceOnly}</p> : (
          <fieldset className="choice">
            <legend>{t.kindTitle}</legend>
            {[false, true].map((value) => (
              <label key={String(value)}>
                <input type="radio" name="kind" checked={real === value} disabled={busy} onChange={() => { setReal(value); onKind(); }} />
                {value ? t.kindReal : t.kindPractice}
              </label>
            ))}
            <p className="hint">{real ? t.kindRealHint(request.contactName, CALL_HOURS.from, CALL_HOURS.to) : t.kindPracticeHint}</p>
          </fieldset>
        ))}
        {real ? (
          <div className="field">
            <label htmlFor="passcode">{t.passcode}</label>
            <input id="passcode" type="password" autoComplete="off" required maxLength={200} value={passcode} onChange={(e) => setPasscode(e.target.value)} aria-describedby="passcode-hint" />
            <p className="hint" id="passcode-hint">{t.passcodeHint}</p>
          </div>
        ) : (
          <div className="field">
            <label htmlFor="scenario">{rehearsal ? t.sampleEnding : t.practiceEnding}</label>
            <select id="scenario" value={scenario} onChange={(e) => setScenario(e.target.value as Scenario)}>
              {SCENARIOS.map((name) => <option key={name} value={name}>{t.scenario[name]}</option>)}
            </select>
          </div>
        )}
        <button className="primary call" type="submit" disabled={busy}><Icon name="phone" />{busy ? t.sending : real ? t.approveReal(request.contactName) : t.approve}</button>
      </form>
      <button className="secondary" type="button" disabled={busy} onClick={onEdit}><Icon name="edit" />{t.edit}</button>
    </Screen>
  );
}

function Calling({ name, connected }: { name: string; connected: boolean }) {
  const { t } = useLanguage();
  return (
    <section className={connected ? "board glow calling connected" : "board glow calling"}>
      <div className="board-inner">
        <span className="handset"><Icon name="phone" size={88} /></span>
        <Title focus>{connected ? t.connected(name) : t.ringing(name)}</Title>
        <p role="status">{connected ? t.connectedHint : t.ringingHint}</p>
      </div>
    </section>
  );
}
