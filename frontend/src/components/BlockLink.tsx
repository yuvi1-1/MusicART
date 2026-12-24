import { useState } from "react";
import { api, errorText } from "../lib/api";
import type { Connection } from "../types";

/** Kept quiet at the foot of someone's gallery. */
function BlockLink({ person, isBlocked, onChange }: { person: { username: string; handle: string }; isBlocked: boolean; onChange: (now: Connection) => void }) {
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState("");

  async function change(method: "PUT" | "DELETE") {
    setProblem("");
    try {
      onChange(await api<Connection>(`/people/${encodeURIComponent(person.handle)}/block`, { method }));
      setAsking(false);
    } catch (error) {
      setProblem(errorText(error));
    }
  }

  return (
    <section className="block">
      {isBlocked ? (
        <p>You blocked {person.username}. <button type="button" className="link" onClick={() => change("DELETE")}>Unblock</button></p>
      ) : asking ? (
        <div className="confirm">
          <p>Block {person.username}? They cannot follow you, like your prints or comment on them, and what they left there is removed. They are not told.</p>
          <div className="actions">
            <button type="button" className="button button-danger" onClick={() => change("PUT")}>Block {person.username}</button>
            <button type="button" className="button" onClick={() => setAsking(false)}>Cancel</button>
          </div>
        </div>
      ) : (
        <button type="button" className="link" onClick={() => setAsking(true)}>Block {person.username}</button>
      )}
      {problem && <p className="problem" role="alert">{problem}</p>}
    </section>
  );
}

export default BlockLink;
