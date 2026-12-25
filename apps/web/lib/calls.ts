"use client";

import type { CallRecord } from "@vakta/core";
import { useSyncExternalStore } from "react";

// Phase 1 keeps sample calls in this browser. Phase 2 moves them to the database.
const KEY = "vakta.sample-calls";
const NONE: CallRecord[] = [];
const listeners = new Set<() => void>();
let cache: CallRecord[] | null = null;

function read(): CallRecord[] {
  if (cache) return cache;
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    cache = Array.isArray(saved) ? (saved as CallRecord[]) : NONE;
  } catch {
    cache = NONE;
  }
  return cache;
}

function write(calls: CallRecord[]) {
  cache = calls;
  try {
    localStorage.setItem(KEY, JSON.stringify(calls));
  } catch {
    // Storage can be full or blocked. The calls then last until the page is closed.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Null until the browser has loaded them. */
export function useCalls(): CallRecord[] | null {
  return useSyncExternalStore(subscribe, read, () => null);
}

export const saveCall = (call: CallRecord) => write([call, ...read()].slice(0, 50));
export const deleteCall = (id: string) => write(read().filter((call) => call.id !== id));
