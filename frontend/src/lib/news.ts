import { useEffect, useSyncExternalStore } from "react";
import { api } from "./api";

// How many likes, comments and follows someone has not seen yet.

const EVERY = 60_000;
const listeners = new Set<() => void>();
let count = 0;
let asked = 0;
let askedFor = "";

function set(next: number) {
  count = next;
  listeners.forEach((listener) => listener());
}

async function ask(handle: string) {
  if (askedFor !== handle) set(0);
  else if (Date.now() - asked < EVERY) return;
  asked = Date.now();
  askedFor = handle;
  try {
    const { count: fresh } = await api<{ count: number }>("/activity/unread");
    if (askedFor === handle) set(fresh);
  } catch {
    // Not worth interrupting anyone. It asks again on a later page.
  }
}

export function clearNews() {
  asked = Date.now();
  set(0);
}

/** Checks again when the page changes, at most once a minute. */
export function useNews(handle: string | undefined, pathname: string) {
  useEffect(() => {
    if (handle) ask(handle);
  }, [handle, pathname]);
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => count
  );
}
