"use client";

import { useLanguage } from "./language";
import { Screen, Title } from "./shell";

export function Privacy() {
  const { t } = useLanguage();
  return (
    <Screen board={<><Title>{t.privacy.title}</Title><p className="lead">{t.privacy.lead}</p></>}>
      {t.privacy.parts.map(({ title, text }) => <section key={title}><h2>{title}</h2><p>{text}</p></section>)}
      <p><a href="https://github.com/Siddhi-sahu/vakta/issues">{t.privacy.contact}</a></p>
    </Screen>
  );
}
