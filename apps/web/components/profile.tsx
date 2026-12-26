"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { signOut } from "@/app/actions";
import { useLanguage } from "./language";

export interface Person {
  name: string;
  email: string;
}

export function Profile({ user }: { user: Person }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const leave = (event: Event) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", leave);
    document.addEventListener("focusin", leave);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", leave);
      document.removeEventListener("focusin", leave);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div className="profile" ref={box}>
      <button ref={button} type="button" className="avatar" aria-label={t.profile} aria-expanded={open} aria-controls="profile" onClick={() => setOpen(!open)}>
        {/* Segmenter, because one Hindi letter can be several characters. */}
        {[...new Intl.Segmenter().segment(user.name.trim())][0]?.segment.toUpperCase() ?? "?"}
      </button>
      <div className="profile-box" id="profile" hidden={!open}>
        <p><b>{user.name}</b><span className="hint">{user.email}</span></p>
        <Link href="/privacy" onClick={() => setOpen(false)}>{t.privacy.title}</Link>
        <form action={signOut}><SignOut label={t.signOut} /></form>
      </div>
    </div>
  );
}

function SignOut({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return <button className="secondary" type="submit" disabled={pending}>{label}</button>;
}
