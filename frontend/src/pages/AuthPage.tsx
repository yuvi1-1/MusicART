import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import PrintCanvas from "../components/PrintCanvas";
import { api, errorText } from "../lib/api";
import { claimDrafts, useDrafts } from "../lib/drafts";
import { FORM_SAMPLES } from "../lib/samples";
import { setSession } from "../lib/session";
import { useTitle } from "../lib/words";
import type { User } from "../types";

function AuthPage({ mode }: { mode: "login" | "register" }) {
  const isNew = mode === "register";
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const drafts = useDrafts();
  const [form, setForm] = useState({ username: "", email: "", password: "" });
  const [problem, setProblem] = useState("");
  const [working, setWorking] = useState(false);
  useTitle(isNew ? "Create your gallery" : "Log in");

  const set = (part: Partial<typeof form>) => setForm((now) => ({ ...now, ...part }));

  // Only follow links inside this site.
  const wanted = params.get("next") ?? "";
  const next = /^\/(?![/\\])/.test(wanted) ? wanted : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setWorking(true);
    setProblem("");
    try {
      const session = await api<{ token: string; user: User }>(`/auth/${mode}`, { method: "POST", body: form });
      setSession(session);
      const hung = await claimDrafts();
      navigate(hung ? (next ?? `/@${session.user.handle}`) : "/start", { replace: true });
    } catch (error) {
      setProblem(errorText(error));
      setWorking(false);
    }
  }

  const art = drafts[0]?.art ?? (isNew ? FORM_SAMPLES.bloom.art : FORM_SAMPLES.ring.art);
  return (
    <section className="auth">
      <form onSubmit={submit}>
        <h1>{isNew ? "Create your gallery" : "Welcome back"}</h1>
        {isNew && drafts.length > 0 && <p>Your {drafts.length === 1 ? "print" : `${drafts.length} prints`} will be hung as soon as you are in.</p>}
        {isNew && (
          <label>
            Name
            <input autoComplete="username" required minLength={3} maxLength={20} pattern="[a-zA-Z0-9_]+" title="Letters, numbers and underscores" value={form.username} onChange={(event) => set({ username: event.target.value })} />
            <span className="hint">Your gallery will be at {location.host}/@{form.username.toLowerCase() || "name"}</span>
          </label>
        )}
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
        <p>
          {isNew ? "Already have one? " : "New here? "}
          <Link to={`${isNew ? "/login" : "/register"}${next ? `?next=${encodeURIComponent(next)}` : ""}`}>{isNew ? "Log in" : "Create your gallery"}</Link>
        </p>
      </form>
      <div className="auth-print"><PrintCanvas art={art} label="A MusicART print" drawOn /></div>
    </section>
  );
}

export default AuthPage;
