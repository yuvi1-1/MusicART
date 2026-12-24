import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import GoogleButton from "../components/GoogleButton";
import PrintCanvas from "../components/PrintCanvas";
import { api, errorText, useApi } from "../lib/api";
import { claimDrafts, useDrafts } from "../lib/drafts";
import { claimFour } from "../lib/four";
import { FORM_SAMPLES } from "../lib/samples";
import { setSession } from "../lib/session";
import { useTitle } from "../lib/words";
import type { User } from "../types";

interface Session {
  token: string;
  user: User;
  /** Google proved the email is theirs, so the old password was switched off. */
  passwordTurnedOff?: boolean;
}

interface NewFromGoogle {
  needsName: true;
  suggestedName: string;
  email: string;
}

function NameField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label>
      Name
      <input autoComplete="username" required minLength={3} maxLength={20} pattern="[a-zA-Z0-9_]+" title="Letters, numbers and underscores" value={value} onChange={(event) => onChange(event.target.value)} />
      <span className="hint">Your gallery will be at {location.host}/@{value.toLowerCase() || "name"}</span>
    </label>
  );
}

function AuthPage({ mode }: { mode: "login" | "register" }) {
  const isNew = mode === "register";
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const drafts = useDrafts();
  const { data: options } = useApi<{ googleClientId: string | null }>("/auth/options");
  const [form, setForm] = useState({ username: "", email: "", password: "" });
  const [problem, setProblem] = useState("");
  const [working, setWorking] = useState(false);
  const [forgot, setForgot] = useState(false);
  // Someone Google knows and we do not. They still need to pick a name.
  const [newcomer, setNewcomer] = useState<{ credential: string; email: string } | null>(null);
  useTitle(newcomer ? "Pick a name" : isNew ? "Create your gallery" : "Log in");

  const set = (part: Partial<typeof form>) => setForm((now) => ({ ...now, ...part }));

  // Only follow links inside this site.
  const wanted = params.get("next") ?? "";
  const next = /^\/(?![/\\])/.test(wanted) ? wanted : null;

  async function enter(session: Session) {
    setSession({ token: session.token, user: session.user });
    const [hung] = await Promise.all([claimDrafts(), claimFour()]);
    if (session.passwordTurnedOff) return navigate("/settings", { replace: true, state: { passwordTurnedOff: true } });
    navigate(hung ? (next ?? `/@${session.user.handle}`) : "/start", { replace: true });
  }

  async function attempt(work: () => Promise<void>) {
    setWorking(true);
    setProblem("");
    try {
      await work();
    } catch (error) {
      setProblem(errorText(error));
      setWorking(false);
    }
  }

  const withPassword = (event: FormEvent) => {
    event.preventDefault();
    attempt(async () => enter(await api<Session>(`/auth/${mode}`, { method: "POST", body: form })));
  };

  const withGoogle = (credential: string) =>
    attempt(async () => {
      const answer = await api<Session | NewFromGoogle>("/auth/google", { method: "POST", body: { credential } });
      if (!("needsName" in answer)) return enter(answer);
      set({ username: answer.suggestedName });
      setNewcomer({ credential, email: answer.email });
      setWorking(false);
    });

  const withName = (event: FormEvent) => {
    event.preventDefault();
    attempt(async () =>
      enter(await api<Session>("/auth/google", { method: "POST", body: { credential: newcomer!.credential, username: form.username } }))
    );
  };

  const art = drafts[0]?.art ?? (isNew || newcomer ? FORM_SAMPLES.bloom.art : FORM_SAMPLES.ring.art);
  const waiting = drafts.length > 0 && <p>Your {drafts.length === 1 ? "print" : `${drafts.length} prints`} will be hung as soon as you are in.</p>;
  const picture = <div className="auth-print"><PrintCanvas art={art} label="A MusicART print" drawOn /></div>;

  if (newcomer) {
    return (
      <section className="auth">
        <form onSubmit={withName}>
          <h1>Pick a name</h1>
          <p>Signed in as {newcomer.email}. Only your name is shown to others.</p>
          {waiting}
          <NameField value={form.username} onChange={(username) => set({ username })} />
          {problem && <p className="problem" role="alert">{problem}</p>}
          <button className="button button-main" disabled={working}>Create your gallery</button>
          <p><button type="button" className="link" onClick={() => { setNewcomer(null); setProblem(""); }}>Use another account</button></p>
        </form>
        {picture}
      </section>
    );
  }

  return (
    <section className="auth">
      <form onSubmit={withPassword}>
        <h1>{isNew ? "Create your gallery" : "Welcome back"}</h1>
        {isNew && waiting}
        {options?.googleClientId && (
          <>
            <GoogleButton onSignIn={withGoogle} />
            <p className="hint">Or use {isNew ? "an email and password" : "your password"}</p>
          </>
        )}
        {isNew && <NameField value={form.username} onChange={(username) => set({ username })} />}
        <label>
          Email
          <input type="email" autoComplete="email" required value={form.email} onChange={(event) => set({ email: event.target.value })} />
        </label>
        <label>
          Password
          <input type="password" autoComplete={isNew ? "new-password" : "current-password"} required minLength={isNew ? 8 : undefined} value={form.password} onChange={(event) => set({ password: event.target.value })} />
          {isNew && <span className="hint">At least 8 characters</span>}
        </label>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <button className="button button-main" disabled={working}>{isNew ? "Create your gallery" : "Log in"}</button>
        {!isNew && options?.googleClientId && (
          forgot ? (
            <div className="help" role="status">
              <p>
                Press the Google button above and choose the email you signed up with. If it is a Gmail address, or one your college or work runs
                on Google, you are straight back in and can set a new password.
              </p>
              <p>We cannot reset passwords for other addresses yet, unless you connected Google in Settings.</p>
            </div>
          ) : (
            <p><button type="button" className="link" onClick={() => setForgot(true)}>Forgot your password?</button></p>
          )
        )}
        <p>
          {isNew ? "Already have one? " : "New here? "}
          <Link to={`${isNew ? "/login" : "/register"}${next ? `?next=${encodeURIComponent(next)}` : ""}`}>{isNew ? "Log in" : "Create your gallery"}</Link>
        </p>
      </form>
      {picture}
    </section>
  );
}

export default AuthPage;
