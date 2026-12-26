"use client";

import { LANGUAGE_CODES, LANGUAGES, LIMITS, maskPhone, showPhone, toIndianMobile, type PlanInput, type SpokenRequest } from "@vakta/core";
import { useState, type FormEvent, type ReactNode } from "react";
import { Icon } from "./icons";
import { useLanguage } from "./language";
import { Mic } from "./mic";
import { Screen, Title } from "./shell";

/** What the form starts with. The last two are only shown, because the server looks them up itself. */
export type Draft = PlanInput & { approved: string | null; phoneLast4: string | null };

const FIELDS = ["chore", "contactName", "phone", "userName"] as const;
type Field = (typeof FIELDS)[number];

export function ChoreForm({ initial, question, problem, focus, busy, onReady }: {
  initial: Draft;
  question: string | null;
  problem: ReactNode;
  focus: boolean;
  busy: boolean;
  onReady: (draft: Draft) => void;
}) {
  const { t, language } = useLanguage();
  const [chore, setChore] = useState(initial.chore);
  const [contactName, setContactName] = useState(initial.contactName);
  const [phone, setPhone] = useState(initial.phoneNumber ?? "");
  const [callLanguage, setCallLanguage] = useState(initial.callLanguage);
  const [userName, setUserName] = useState(initial.userName);
  const [missing, setMissing] = useState<Set<Field>>(new Set());

  /** Fills in what was said, keeps the rest, and says what to do next. */
  function fill(spoken: SpokenRequest): string {
    // A second recording adds to the message, so nothing already said is lost.
    if (spoken.chore) setChore((old) => (old.trim() ? `${old.trim()} ${spoken.chore}` : spoken.chore!).slice(0, LIMITS.chore));
    if (spoken.contactName) setContactName(spoken.contactName);
    // An unclear number clears the old one, or a failed correction would still call the wrong person.
    if (spoken.phoneNumber || spoken.badNumber) setPhone(spoken.phoneNumber ? showPhone(spoken.phoneNumber) : "");
    if (spoken.callLanguage) setCallLanguage(spoken.callLanguage);
    setMissing(new Set());
    if (spoken.badNumber) return t.heardBadNumber;
    if (!spoken.chore && !chore.trim()) return t.stillNeed.chore;
    if (!spoken.contactName && !contactName.trim()) return t.stillNeed.contactName;
    if (!spoken.phoneNumber && !phone.trim() && !initial.fromCallId) return t.stillNeed.phone;
    return t.micDone;
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const phoneNumber = toIndianMobile(phone);
    const useSaved = !phone.trim() && initial.fromCallId !== null;
    const problems = new Set<Field>();
    if (!chore.trim()) problems.add("chore");
    if (!contactName.trim()) problems.add("contactName");
    if (!phoneNumber && !useSaved) problems.add("phone");
    if (!userName.trim()) problems.add("userName");
    setMissing(problems);
    const first = FIELDS.find((field) => problems.has(field));
    if (first) return document.getElementById(first)?.focus();
    onReady({
      ...initial, chore: chore.trim(), contactName: contactName.trim(), userName: userName.trim(),
      phoneNumber, callLanguage, reportLanguage: language,
    });
  }

  const field = (id: Field, error: string, hint?: string) => ({
    props: {
      id, "aria-invalid": missing.has(id) || undefined,
      "aria-describedby": missing.has(id) ? `${id}-error` : hint ? `${id}-hint` : undefined,
    },
    note: missing.has(id)
      ? <p className="error" id={`${id}-error`}><Icon name="alert" size={18} />{error}</p>
      : hint && <p className="hint" id={`${id}-hint`}>{hint}</p>,
  });
  const choreField = field("chore", t.needChore);
  const contactField = field("contactName", t.needContact);
  const phoneField = field("phone", t.needPhone, initial.phoneLast4 ? t.savedPhone : t.phoneHint);
  const nameField = field("userName", t.needName, t.yourNameHint);

  return (
    <form onSubmit={submit} noValidate>
      <Screen board={<>
        <Title focus={focus}>{t.followTitle[initial.callType]}</Title>
        {initial.approved
          ? <Terms label={t.approvedTerms}>{initial.approved}</Terms>
          : <Mic onSpoken={fill} />}
      </>}>
        {problem}
        {question && <p className="question" role="alert"><Icon name="alert" />{question}</p>}
        <div className="field">
          <label htmlFor="chore">{t.chore}</label>
          <textarea {...choreField.props} rows={3} maxLength={LIMITS.chore} placeholder={t.chorePlaceholder} value={chore} onChange={(e) => setChore(e.target.value)} />
          {choreField.note}
        </div>
        <h2>{t.whoTitle}</h2>
        <div className="field">
          <label htmlFor="contactName">{t.contactName}</label>
          <input {...contactField.props} maxLength={LIMITS.name} autoComplete="off" value={contactName} onChange={(e) => setContactName(e.target.value)} />
          {contactField.note}
        </div>
        <div className="field">
          <label htmlFor="phone">{t.phone}</label>
          <input {...phoneField.props} placeholder={initial.phoneLast4 ? maskPhone(initial.phoneLast4) : undefined} type="tel" inputMode="tel" maxLength={20} autoComplete="off" value={phone} onChange={(e) => setPhone(e.target.value)} />
          {phoneField.note}
        </div>
        <fieldset className="choice">
          <legend>{t.theirLanguage}</legend>
          {LANGUAGE_CODES.map((code) => (
            <label key={code} lang={LANGUAGES[code].tag}>
              <input type="radio" name="callLanguage" checked={callLanguage === code} onChange={() => setCallLanguage(code)} />
              {LANGUAGES[code].ownName}
            </label>
          ))}
          <p className="hint">{t.languageHint}</p>
        </fieldset>
        <div className="field">
          <label htmlFor="userName">{t.yourName}</label>
          <input {...nameField.props} maxLength={LIMITS.name} autoComplete="name" value={userName} onChange={(e) => setUserName(e.target.value)} />
          {nameField.note}
        </div>
        <button className="primary" type="submit" disabled={busy}>{busy ? t.preparing : t.prepare}</button>
      </Screen>
    </form>
  );
}

export function Terms({ label, children }: { label: string; children: ReactNode }) {
  return <div className="terms"><p>{label}</p><strong>{children}</strong></div>;
}
