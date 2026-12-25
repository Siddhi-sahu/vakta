"use client";

import Link from "next/link";
import { createContext, useContext, type ReactNode } from "react";
import { rehearsalApi, serverApi, type Api } from "@/lib/api";
import { ApiProblem, type Problem } from "@/lib/problem";
import { Icon } from "./icons";
import { useLanguage } from "./language";

const Context = createContext(false);

export function ApiProvider({ rehearsal, children }: { rehearsal: boolean; children: ReactNode }) {
  return <Context value={rehearsal}>{children}</Context>;
}

export const useApi = (): Api => (useContext(Context) ? rehearsalApi : serverApi);

export const problemOf = (error: unknown): Problem => (error instanceof ApiProblem ? error.code : "unavailable");

export function ProblemNote({ problem, limit }: { problem: Problem; limit?: string }) {
  const { t } = useLanguage();
  return (
    <p className="question" role="alert">
      <Icon name="alert" />
      <span>{problem === "limit" && limit ? limit : t.problem[problem]} {problem === "signed_out" && <Link href="/">{t.signIn}</Link>}</span>
    </p>
  );
}
