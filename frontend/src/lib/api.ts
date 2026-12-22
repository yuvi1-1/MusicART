import { useCallback, useEffect, useState } from "react";
import { getToken, setSession } from "./session";

// Every request to the backend goes through here.

const BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  let response: Response;
  try {
    response = await fetch(`${BASE}/api${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      // Finish saving even if the person closes the page straight after.
      keepalive: options.method !== undefined,
    });
  } catch {
    throw new ApiError(0, "Could not connect. Check your internet and try again.");
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    // The sign-in ran out, so stop showing the person as signed in.
    if (response.status === 401 && token) setSession(null);
    throw new ApiError(response.status, data?.message ?? "Something went wrong. Try again.");
  }
  return data as T;
}

interface Loaded<T> {
  path: string;
  data?: T;
  error?: ApiError;
}

/** Load something when a page opens. Pass null to wait. */
export function useApi<T>(path: string | null) {
  const [loaded, setLoaded] = useState<Loaded<T>>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (path === null) return;
    let current = true;
    api<T>(path).then(
      (data) => current && setLoaded({ path, data }),
      (error) => current && setLoaded({ path, error })
    );
    return () => {
      current = false;
    };
  }, [path, attempt]);

  const reload = useCallback(() => {
    // After a failure, show that it is loading again. Otherwise keep what is on the page.
    setLoaded((now) => (now?.error ? undefined : now));
    setAttempt((n) => n + 1);
  }, []);
  const ready = loaded?.path === path ? loaded : undefined;
  return { data: ready?.data, error: ready?.error, loading: path !== null && !ready, reload };
}

export function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Try again.";
}
