"use client";

import Link from "next/link";
import { useLanguage } from "./language";
import { Screen, Title } from "./shell";

/** A whole page that only says something went wrong. */
export function Message({ kind }: { kind: "missing" | "broken" }) {
  const { t } = useLanguage();
  const { title, help } = t.page[kind];
  return (
    <Screen board={<><Title>{title}</Title><p className="lead">{help}</p></>}>
      {/* Leads to a new call when you are signed in. */}
      <Link className="primary" href="/">{t.page.home}</Link>
    </Screen>
  );
}
