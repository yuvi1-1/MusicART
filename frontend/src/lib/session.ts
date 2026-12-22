import { useSyncExternalStore } from "react";
import type { User } from "../types";

// Who is signed in. Kept in the browser so a refresh does not sign you out.

interface Session {
  token: string;
  user: User;
}

const KEY = "musicart_session";
const listeners = new Set<() => void>();
let session: Session | null = read();

function read(): Session | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return saved?.token && saved?.user?.handle ? saved : null;
  } catch {
    return null;
  }
}

export function getToken() {
  return session?.token ?? null;
}

export function setSession(next: Session | null) {
  session = next;
  try {
    if (next) localStorage.setItem(KEY, JSON.stringify(next));
    else localStorage.removeItem(KEY);
  } catch {
    // Storage can be blocked. The session then lasts until the tab closes.
  }
  listeners.forEach((listener) => listener());
}

export function updateUser(user: User) {
  if (session) setSession({ ...session, user });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useUser(): User | null {
  return useSyncExternalStore(subscribe, () => session)?.user ?? null;
}
