"use client";

import { useSyncExternalStore } from "react";
import { MEMORY_ITEM_IDS } from "@/data/archive";

const KEY = "moh-memories-v2";
const EMPTY: string[] = [];

let cache: string[] | null = null;
const listeners = new Set<() => void>();
const restoreListeners = new Set<(id: string) => void>();

function read(): string[] {
  if (cache) return cache;
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    cache = Array.isArray(parsed)
      ? [...new Set(parsed.filter((x): x is string => typeof x === "string" && MEMORY_ITEM_IDS.has(x)))]
      : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(next: string[]) {
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable: keep in memory only */
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    cache = null; // another tab changed progress
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Restore a memory. Returns false if it was already restored (never counts twice). */
export function restoreMemory(id: string): boolean {
  if (!MEMORY_ITEM_IDS.has(id)) return false;
  const current = read();
  if (current.includes(id)) return false;
  write([...current, id]);
  restoreListeners.forEach((l) => l(id));
  return true;
}

export function forgetMemories() {
  write([]);
}

export function onMemoryRestored(listener: (id: string) => void) {
  restoreListeners.add(listener);
  return () => {
    restoreListeners.delete(listener);
  };
}

export function useMuseumProgress() {
  const restored = useSyncExternalStore(subscribe, read, () => EMPTY);
  return {
    restored,
    count: restored.length,
    total: MEMORY_ITEM_IDS.size,
    isRestored: (id: string) => restored.includes(id),
  };
}
