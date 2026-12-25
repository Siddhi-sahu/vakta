"use client";

import { useEffect, useState } from "react";
import type { Problem } from "@/lib/problem";
import { problemOf } from "./api";

type Loaded<T> = { state: "loading" } | { state: "ready"; value: T } | { state: "problem"; problem: Problem };

/** Loads something once, and again whenever `key` changes. */
export function useLoaded<T>(load: () => Promise<T>, key: string): Loaded<T> {
  const [result, setResult] = useState<{ key: string; loaded: Loaded<T> } | null>(null);
  useEffect(() => {
    let current = true;
    load().then(
      (value) => current && setResult({ key, loaded: { state: "ready", value } }),
      (error: unknown) => current && setResult({ key, loaded: { state: "problem", problem: problemOf(error) } }),
    );
    return () => {
      current = false;
    };
    // `load` is a new function on every render. `key` says when it really changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return result?.key === key ? result.loaded : { state: "loading" };
}
