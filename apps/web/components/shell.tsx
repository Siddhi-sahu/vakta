"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { signOut } from "@/app/actions";
import { useApi } from "./api";
import { Icon } from "./icons";
import { LanguageSwitch, useLanguage } from "./language";

export function Shell({ signedIn, children }: { signedIn: boolean; children: ReactNode }) {
  const { t } = useLanguage();
  const { rehearsal } = useApi();
  return (
    <div className={signedIn ? undefined : "glow"}>
      <header className="top">
        <Link className="brand" href={signedIn ? "/new" : "/"}>Vakta <span lang="hi">वक्ता</span></Link>
        <LanguageSwitch />
        {signedIn && (
          <nav>
            {/* A plain link, so it also restarts the form when you are already on it. */}
            <a href="/new"><Icon name="plus" size={20} />{t.newCall}</a>
            <Link href="/history"><Icon name="clock" size={20} />{t.history}</Link>
            <form action={signOut}><button type="submit">{t.signOut}</button></form>
          </nav>
        )}
      </header>
      {signedIn && <p className="sample">{rehearsal ? t.sampleData : t.practice}</p>}
      <main>{children}</main>
    </div>
  );
}

/** The board holds the one main thing on a screen. The white card beside it holds the rest. */
export function Screen({ board, children }: { board: ReactNode; children: ReactNode }) {
  return (
    <div className="screen">
      <section className="board"><div className="board-inner">{board}</div></section>
      <div className="sheet">{children}</div>
    </div>
  );
}

export function Loading() {
  const { t } = useLanguage();
  return <p role="status">{t.loading}</p>;
}

/** Moves focus to the new heading when the step changes, so keyboards and screen readers follow. */
export function Title({ focus = false, children }: { focus?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!focus) return;
    window.scrollTo(0, 0);
    ref.current?.focus({ preventScroll: true });
  }, [focus]);
  return <h1 ref={ref} tabIndex={-1}>{children}</h1>;
}
