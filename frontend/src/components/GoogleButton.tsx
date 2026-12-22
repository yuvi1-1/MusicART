import { useEffect, useId, useRef, useState } from "react";
import { useApi } from "../lib/api";

// Google's own sign-in button. The script only loads on pages that show it.
// https://developers.google.com/identity/gsi/web/reference/js-reference

interface GoogleId {
  initialize(options: { client_id: string; callback: (answer: { credential: string; state?: string }) => void }): void;
  renderButton(element: HTMLElement, options: { theme: string; size: string; text: string; width: number; state: string }): void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

let loading: Promise<GoogleId> | null = null;
let startedFor = "";

// Google allows one listener for the whole page, but Settings can show two
// buttons, and one of them deletes the account. So every button has a name,
// Google repeats that name in its answer, and only that button hears it.
const buttons = new Map<string, (credential: string) => void>();

function start(google: GoogleId, clientId: string) {
  if (startedFor === clientId) return;
  startedFor = clientId;
  google.initialize({ client_id: clientId, callback: ({ credential, state }) => buttons.get(state ?? "")?.(credential) });
}

function loadGoogle() {
  loading ??= new Promise<GoogleId>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => (window.google ? resolve(window.google.accounts.id) : reject(new Error("Google did not load")));
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error("Google did not load"));
    };
    document.head.append(script);
  });
  return loading;
}

interface Props {
  /** Gets a short-lived note from Google saying who the person is. */
  onSignIn: (credential: string) => void;
  /** "continue_with" when signing in, "signin_with" to confirm it is you. */
  text?: "continue_with" | "signin_with";
}

/** Shows nothing on sites that have not set Google up. */
function GoogleButton({ onSignIn, text = "continue_with" }: Props) {
  const { data } = useApi<{ googleClientId: string | null }>("/auth/options");
  const clientId = data?.googleClientId;
  const place = useRef<HTMLDivElement>(null);
  const name = useId();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    buttons.set(name, onSignIn);
    return () => {
      buttons.delete(name);
    };
  }, [name, onSignIn]);

  useEffect(() => {
    if (!clientId) return;
    let current = true;
    loadGoogle().then(
      (google) => {
        if (!current || !place.current) return;
        start(google, clientId);
        google.renderButton(place.current, { theme: "outline", size: "large", text, width: Math.min(place.current.clientWidth, 400), state: name });
      },
      () => current && setFailed(true)
    );
    return () => {
      current = false;
    };
  }, [clientId, text, name]);

  if (!clientId) return null;
  if (failed) return <p className="hint">Google sign-in did not load. A blocker or the app you opened this in may be stopping it.</p>;
  return <div ref={place} className="google" />;
}

export default GoogleButton;
