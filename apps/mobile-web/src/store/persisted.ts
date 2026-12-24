"use client";

import { useSyncExternalStore } from "react";

// Tiny localStorage-backed store: one value, shared across components and
// tabs, rendered as `fallback` on the server so hydration always matches.
export function createPersistedStore<T>(key: string, fallback: T, validate: (value: unknown) => T) {
  let value = fallback;
  let loaded = false;
  const listeners = new Set<() => void>();

  const load = () => {
    if (loaded || typeof window === "undefined") return;
    loaded = true;
    try {
      value = validate(JSON.parse(window.localStorage.getItem(key) ?? "null"));
    } catch {
      value = fallback;
    }
  };

  const set = (next: T | ((current: T) => T)) => {
    load();
    value = typeof next === "function" ? (next as (current: T) => T)(value) : next;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage full or blocked: keep in-memory value */
    }
    listeners.forEach((listener) => listener());
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    const onStorage = (event: StorageEvent) => {
      if (event.key !== key) return;
      loaded = false;
      load();
      listener();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  };

  const get = () => {
    load();
    return value;
  };

  const use = () => useSyncExternalStore(subscribe, get, () => fallback);

  return { use, get, set };
}
