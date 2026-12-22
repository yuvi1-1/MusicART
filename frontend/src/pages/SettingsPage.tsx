import { useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import { api, errorText } from "../lib/api";
import { setSession, useUser } from "../lib/session";
import { saveFile } from "../lib/share";
import { useTitle } from "../lib/words";
import type { User } from "../types";

/** Signs out and starts again from the front page, with nothing left in memory. */
function leave() {
  setSession(null);
  window.location.assign("/");
}

function ChangePassword() {
  const [form, setForm] = useState({ password: "", newPassword: "" });
  const [message, setMessage] = useState("");
  const [problem, setProblem] = useState("");

  async function save(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    setProblem("");
    try {
      setSession(await api<{ token: string; user: User }>("/auth/me/password", { method: "POST", body: form }));
      setForm({ password: "", newPassword: "" });
      setMessage("Password changed. Other devices have been signed out.");
    } catch (error) {
      setProblem(errorText(error));
    }
  }

  return (
    <form onSubmit={save}>
      <label>
        Current password
        <input type="password" autoComplete="current-password" required value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} />
      </label>
      <label>
        New password
        <input type="password" autoComplete="new-password" required minLength={8} value={form.newPassword} onChange={(event) => setForm({ ...form, newPassword: event.target.value })} />
        <span className="hint">At least 8 characters</span>
      </label>
      <button className="button">Change password</button>
      {problem && <p className="problem" role="alert">{problem}</p>}
      <p className="hint" role="status">{message}</p>
    </form>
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

function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState("");

  async function remove(event: FormEvent) {
    event.preventDefault();
    try {
      await api("/auth/me/delete", { method: "POST", body: { password } });
      leave();
    } catch (error) {
      setProblem(errorText(error));
    }
  }

  if (!open) return <button type="button" className="link" onClick={() => setOpen(true)}>Delete your account</button>;
  return (
    <form className="confirm" onSubmit={remove}>
      <p>This deletes your gallery, every print and note, your saved albums and your place in clubs. It cannot be undone.</p>
      <label>
        Your password
        <input type="password" autoComplete="current-password" required autoFocus value={password} onChange={(event) => setPassword(event.target.value)} />
      </label>
      {problem && <p className="problem" role="alert">{problem}</p>}
      <div className="actions">
        <button className="button button-danger">Delete everything</button>
        <button type="button" className="button" onClick={() => setOpen(false)}>Keep my account</button>
      </div>
    </form>
  );
}

function SettingsPage() {
  const user = useUser();
  useTitle("Settings");
  if (!user) return <Navigate to="/login?next=/settings" replace />;

  return (
    <>
      <section className="again">
        <h1>Settings</h1>
        <p>Signed in as {user.username}, {user.email}</p>
        <div className="actions">
          <button type="button" className="button" onClick={leave}>Log out</button>
          <Link to={`/@${user.handle}`}>Back to your gallery</Link>
        </div>
      </section>
      <section className="settings">
        <h2>Password</h2>
        <ChangePassword />
      </section>
      <section className="settings">
        <h2>Your data</h2>
        <p>Get a copy of every print, note, saved album and follow, in one file. <Link to="/privacy">What we keep, and why</Link></p>
        <DownloadData handle={user.handle} />
        <DeleteAccount />
      </section>
    </>
  );
}

export default SettingsPage;
