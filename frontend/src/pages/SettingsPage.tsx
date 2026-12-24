import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import GoogleButton from "../components/GoogleButton";
import { api, errorText, useApi } from "../lib/api";
import { setSession, updateUser, useUser } from "../lib/session";
import { saveFile } from "../lib/share";
import { useTitle } from "../lib/words";
import type { User } from "../types";

/** Signs out and starts again from the front page, with nothing left in memory. */
function leave() {
  setSession(null);
  window.location.assign("/");
}

/** A password, or a Google sign-in from just now. Either proves it is you. */
type Proof = { password: string } | { credential: string };

function SetPassword({ user, onChanged }: { user: User; onChanged: () => void }) {
  const [form, setForm] = useState({ password: "", newPassword: "" });
  const [message, setMessage] = useState("");
  const [problem, setProblem] = useState("");
  const ready = form.newPassword.length >= 8;

  async function save(proof: Proof) {
    setMessage("");
    setProblem("");
    if (!ready) return setProblem("Type a new password of at least 8 characters first");
    try {
      const session = await api<{ token: string; user: User }>("/auth/me/password", { method: "POST", body: { ...proof, newPassword: form.newPassword } });
      setSession(session);
      setForm({ password: "", newPassword: "" });
      setMessage("Password saved. Other devices have been signed out.");
      onChanged();
    } catch (error) {
      setProblem(errorText(error));
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (user.hasPassword) save({ password: form.password });
      }}
    >
      {user.hasPassword ? (
        <label>
          Current password
          <input type="password" autoComplete="current-password" required value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} />
        </label>
      ) : (
        <p>You sign in with Google. You can add a password as a second way in.</p>
      )}
      <label>
        New password
        <input type="password" autoComplete="new-password" required minLength={8} value={form.newPassword} onChange={(event) => setForm({ ...form, newPassword: event.target.value })} />
        <span className="hint">At least 8 characters</span>
      </label>
      {user.hasPassword && <button className="button">Change password</button>}
      {user.hasGoogle && (
        <>
          <p className="hint">{user.hasPassword ? "Forgot the current one? Confirm with Google instead." : "Confirm with Google to save it."}</p>
          <GoogleButton text="signin_with" onSignIn={(credential) => save({ credential })} />
        </>
      )}
      {problem && <p className="problem" role="alert">{problem}</p>}
      <p className="hint" role="status">{message}</p>
    </form>
  );
}

/** For people with a password, so a forgotten one never locks them out. */
function ConnectGoogle({ onChanged }: { onChanged: () => void }) {
  const { data: options } = useApi<{ googleClientId: string | null }>("/auth/options");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState("");
  if (!options?.googleClientId) return null;

  async function connect(credential: string) {
    setProblem("");
    try {
      const { user } = await api<{ user: User }>("/auth/me/google", { method: "POST", body: { credential, password } });
      updateUser(user);
      onChanged();
    } catch (error) {
      setProblem(errorText(error));
    }
  }

  return (
    <section className="settings">
      <h2>Never get locked out</h2>
      <p>Connect a Google account. If you forget your password, it gets you back in.</p>
      <label>
        Your password
        <input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
      </label>
      <GoogleButton onSignIn={connect} />
      {problem && <p className="problem" role="alert">{problem}</p>}
    </section>
  );
}

function DownloadData({ handle }: { handle: string }) {
  const [message, setMessage] = useState("");

  async function download() {
    setMessage("Collecting your data");
    try {
      const data = await api<unknown>("/auth/me/data");
      saveFile(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }), `musicart-${handle}.json`);
      setMessage("Saved to your downloads");
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  return (
    <div className="actions">
      <button type="button" className="button" onClick={download}>Download your data</button>
      <span className="hint" role="status">{message}</span>
    </div>
  );
}

function DeleteAccount({ user }: { user: User }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState("");

  async function remove(proof: Proof) {
    setProblem("");
    try {
      await api("/auth/me/delete", { method: "POST", body: proof });
      leave();
    } catch (error) {
      setProblem(errorText(error));
    }
  }

  if (!open) return <button type="button" className="link" onClick={() => setOpen(true)}>Delete your account</button>;
  return (
    <form
      className="confirm"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        if (user.hasPassword) remove({ password });
      }}
    >
      <p>This deletes your gallery, every print and note, your saved albums and your place in clubs. It cannot be undone.</p>
      {user.hasPassword ? (
        <label>
          Your password
          <input type="password" autoComplete="current-password" required autoFocus value={password} onChange={(event) => setPassword(event.target.value)} />
        </label>
      ) : (
        <>
          <p>Signing in with Google here deletes everything straight away.</p>
          <GoogleButton text="signin_with" onSignIn={(credential) => remove({ credential })} />
        </>
      )}
      {problem && <p className="problem" role="alert">{problem}</p>}
      <div className="actions">
        {user.hasPassword && <button className="button button-danger">Delete everything</button>}
        <button type="button" className="button" onClick={() => setOpen(false)}>Keep my account</button>
      </div>
    </form>
  );
}

function BlockedPeople() {
  const { data, reload } = useApi<{ people: { username: string; handle: string }[] }>("/people/blocked");
  const [problem, setProblem] = useState("");
  if (!data?.people.length) return null;

  async function unblock(handle: string) {
    try {
      await api(`/people/${encodeURIComponent(handle)}/block`, { method: "DELETE" });
      reload();
    } catch (error) {
      setProblem(errorText(error));
    }
  }

  return (
    <section className="settings members">
      <h2>People you blocked</h2>
      <ul>
        {data.people.map((person) => (
          <li key={person.handle}>
            {person.username}
            <button type="button" className="link" aria-label={`Unblock ${person.username}`} onClick={() => unblock(person.handle)}>Unblock</button>
          </li>
        ))}
      </ul>
      {problem && <p className="problem" role="alert">{problem}</p>}
    </section>
  );
}

function SettingsPage() {
  const saved = useUser();
  const passwordTurnedOff = Boolean(useLocation().state?.passwordTurnedOff);
  // What this browser remembers can be old, so ask how they sign in today.
  const { data, reload } = useApi<{ user: User }>(saved ? "/auth/me" : null);
  useTitle("Settings");
  if (!saved) return <Navigate to="/login?next=/settings" replace />;
  const user = data?.user;

  return (
    <>
      <section className="again">
        <h1>Settings</h1>
        {passwordTurnedOff && (
          <div className="help" role="status">
            <p><b>You are back in.</b> Your old password no longer works, and other devices have been signed out. Set a new password below, or keep using Google.</p>
          </div>
        )}
        <p>Signed in as {saved.username}, {saved.email}</p>
        <div className="actions">
          <button type="button" className="button" onClick={leave}>Log out</button>
          <Link to={`/@${saved.handle}`}>Back to your gallery</Link>
        </div>
      </section>
      {user && (
        <section className="settings">
          <h2>Password</h2>
          <SetPassword user={user} onChanged={reload} />
        </section>
      )}
      {user?.hasPassword && !user.hasGoogle && <ConnectGoogle onChanged={reload} />}
      <BlockedPeople />
      <section className="settings">
        <h2>Your data</h2>
        <p>Get a copy of everything you made and saved here, in one file. <Link to="/privacy">What we keep, and why</Link></p>
        <DownloadData handle={saved.handle} />
        {user && <DeleteAccount user={user} />}
      </section>
    </>
  );
}

export default SettingsPage;
