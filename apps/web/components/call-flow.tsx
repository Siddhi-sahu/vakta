"use client";

import {
  LANGUAGES, maskPhone, sampleCall, samplePlan, SCENARIOS,
  type CallPlan, type CallRecord, type CallRequest, type CallType, type Scenario,
} from "@vakta/core";
import { useEffect, useState } from "react";
import { saveCall, useCalls } from "@/lib/calls";
import { ChoreForm, Terms } from "./chore-form";
import { Icon } from "./icons";
import { useLanguage } from "./language";
import { Listen } from "./listen";
import { Result } from "./result";
import { Screen, Title } from "./shell";

type Step =
  | { name: "chore"; question: string | null }
  | { name: "check"; plan: CallPlan }
  | { name: "call"; scenario: Scenario }
  | { name: "result"; call: CallRecord };

/** `from` and `next` arrive when a past call is followed up. */
export function NewCall({ userName, from, next }: { userName: string; from?: string; next?: string }) {
  const { language } = useLanguage();
  const calls = useCalls();
  if (from && !calls) return null;
  const earlier = calls?.find((call) => call.id === from);
  const initial: CallRequest = earlier
    ? followUp({ ...earlier.request, phoneNumber: null }, earlier, next)
    : {
        callType: "ask_info", chore: "", approved: null, userName, contactName: "",
        callLanguage: "hi", reportLanguage: language, route: "phone", phoneNumber: null,
      };
  return <Flow key={earlier?.id ?? "new"} initial={initial} />;
}

function followUp(request: CallRequest, call: CallRecord, next?: string): CallRequest {
  const offer = call.report?.offer;
  if (next === "confirm" && offer) return { ...request, callType: "confirm", approved: offer };
  if (next === "check_done") return { ...request, callType: "check_done", approved: null };
  return request;
}

function Flow({ initial }: { initial: CallRequest }) {
  const [request, setRequest] = useState(initial);
  const [step, setStep] = useState<Step>({ name: "chore", question: null });
  const [moved, setMoved] = useState(false);

  function go(next: Step) {
    setMoved(true);
    setStep(next);
  }

  function prepare(next: CallRequest) {
    setRequest(next);
    const plan = samplePlan(next);
    go(plan.clear ? { name: "check", plan } : { name: "chore", question: plan.question });
  }

  switch (step.name) {
    case "chore":
      return <ChoreForm initial={request} question={step.question} focus={moved && !step.question} onReady={prepare} />;
    case "check":
      return (
        <Check request={request} plan={step.plan} onEdit={() => go({ name: "chore", question: null })}
          onApprove={(scenario) => go({ name: "call", scenario })} />
      );
    case "call":
      return (
        <Calling request={request} scenario={step.scenario} onEnd={(call) => {
          saveCall(call);
          go({ name: "result", call });
        }} />
      );
    case "result":
      return (
        <Result call={step.call} focus onNext={(next?: CallType) => {
          if (next) prepare(followUp(request, step.call, next));
          else go({ name: "chore", question: null });
        }} />
      );
  }
}

function Check({ request, plan, onApprove, onEdit }: {
  request: CallRequest; plan: CallPlan; onApprove: (scenario: Scenario) => void; onEdit: () => void;
}) {
  const { t } = useLanguage();
  const [scenario, setScenario] = useState<Scenario>("answered");
  const confirming = plan.callType === "confirm";
  const heading = confirming ? t.willConfirm : t.willSettle;
  const aloud = [
    plan.openingLineMeaning ?? plan.openingLine, `${heading}:`, ...(request.approved ? [request.approved] : plan.goalsForUser),
    t.promise[plan.callType],
  ].join(" ");

  return (
    <Screen board={<>
      <Title focus>{t.checkTitle}</Title>
      <blockquote lang={LANGUAGES[request.callLanguage].tag}>{plan.openingLine}</blockquote>
      {plan.openingLineMeaning && <p className="meaning"><b>{t.meaning}:</b> {plan.openingLineMeaning}</p>}
      <Listen text={aloud} language={request.reportLanguage} />
    </>}>
      <p className="callee"><Icon name="phone" /><span>{t.calling} <b>{request.contactName}</b><br />{request.phoneNumber && maskPhone(request.phoneNumber)}</span></p>
      <p className="task">{plan.task}</p>
      <h2>{heading}</h2>
      {request.approved
        ? <Terms label={t.approvedTerms}>{request.approved}</Terms>
        : <ul className="goals">{plan.goalsForUser.map((goal) => <li key={goal}><Icon name="check" size={20} />{goal}</li>)}</ul>}
      <p>{t.promise[plan.callType]}</p>
      <p className="hint">{t.recorded}</p>
      <div className="field sample-choice">
        <label htmlFor="scenario">{t.sampleEnding}</label>
        <select id="scenario" value={scenario} onChange={(e) => setScenario(e.target.value as Scenario)}>
          {SCENARIOS.map((name) => <option key={name} value={name}>{t.scenario[name]}</option>)}
        </select>
      </div>
      <button className="primary call" type="button" onClick={() => onApprove(scenario)}><Icon name="phone" />{t.approve}</button>
      <button className="secondary" type="button" onClick={onEdit}><Icon name="edit" />{t.edit}</button>
    </Screen>
  );
}

const NEVER_CONNECTS: Scenario[] = ["no_answer", "busy", "failed"];

function Calling({ request, scenario, onEnd }: {
  request: CallRequest; scenario: Scenario; onEnd: (call: CallRecord) => void;
}) {
  const { t } = useLanguage();
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const finish = () => onEnd(sampleCall(request, scenario, crypto.randomUUID(), new Date().toISOString()));
    const timer = connected || NEVER_CONNECTS.includes(scenario)
      ? setTimeout(finish, 3000)
      : setTimeout(() => setConnected(true), 2500);
    return () => clearTimeout(timer);
    // onEnd changes on every render, but the call must only end once per state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected, request, scenario]);

  return (
    <section className={connected ? "board glow calling connected" : "board glow calling"}>
      <div className="board-inner">
        <span className="handset"><Icon name="phone" size={88} /></span>
        <Title focus>{connected ? t.connected(request.contactName) : t.ringing(request.contactName)}</Title>
        <p role="status">{connected ? t.connectedHint : t.ringingHint}</p>
      </div>
    </section>
  );
}
