import { useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { api, errorText, useApi } from "../lib/api";
import { useUser } from "../lib/session";
import { ago } from "../lib/words";
import type { Comment, Print } from "../types";
import { PartFailed } from "./Notice";

function OneComment({ comment, onGone }: { comment: Comment; onGone: () => void }) {
  const user = useUser();
  const [state, setState] = useState<"shown" | "reported" | "blocked">("shown");
  const [problem, setProblem] = useState("");

  async function attempt(work: () => Promise<unknown>, then: () => void) {
    setProblem("");
    try {
      await work();
      then();
    } catch (error) {
      setProblem(errorText(error));
    }
  }

  const name = comment.user.username;
  if (state === "blocked") return <li className="hint" role="status">You will not hear from {name} again. You can undo this in Settings.</li>;
  if (state === "reported") {
    return (
      <li className="hint" role="status">
        Thanks. You will not see that comment again.{" "}
        <button type="button" className="link" onClick={() => attempt(() => api(`/people/${comment.user.handle}/block`, { method: "PUT" }), () => setState("blocked"))}>Block {name}</button>
        {problem && <span className="problem" role="alert"> {problem}</span>}
      </li>
    );
  }

  return (
    <li>
      <p className="comment-by"><Link to={`/@${comment.user.handle}`}>{name}</Link> <time dateTime={comment.at}>{ago(comment.at)}</time></p>
      <p className="comment-text">{comment.text}</p>
      <p className="comment-actions">
        {comment.canDelete && (
          <button type="button" className="link" aria-label={`Delete the comment by ${name}`} onClick={() => attempt(() => api(`/comments/${comment.id}`, { method: "DELETE" }), onGone)}>Delete</button>
        )}
        {user && !comment.isMine && (
          <button type="button" className="link" aria-label={`Report the comment by ${name}`} onClick={() => attempt(() => api(`/comments/${comment.id}/report`, { method: "POST" }), () => setState("reported"))}>Report</button>
        )}
        {problem && <span className="problem" role="alert">{problem}</span>}
      </p>
    </li>
  );
}

/** What people said about a print. */
function Comments({ print }: { print: Print }) {
  const user = useUser();
  const { pathname } = useLocation();
  const { data, error, loading, reload } = useApi<{ comments: Comment[] }>(`/prints/${print.id}/comments`);
  const [added, setAdded] = useState<Comment[]>([]);
  const [gone, setGone] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState("");
  const comments = [...(data?.comments ?? []), ...added].filter((comment) => !gone.includes(comment.id));

  async function send(event: FormEvent) {
    event.preventDefault();
    setSending(true);
    setProblem("");
    try {
      const { comment } = await api<{ comment: Comment }>(`/prints/${print.id}/comments`, { method: "POST", body: { text } });
      setAdded((now) => [...now, comment]);
      setText("");
    } catch (caught) {
      setProblem(errorText(caught));
    }
    setSending(false);
  }

  return (
    <section className="comments">
      <h2>Comments</h2>
      {error && <PartFailed message={error.message} onRetry={reload} />}
      {comments.length > 0 && (
        <ol>
          {comments.map((comment) => <OneComment key={comment.id} comment={comment} onGone={() => setGone((now) => [...now, comment.id])} />)}
        </ol>
      )}
      {!loading && !error && comments.length === 0 && <p>{print.isOwner ? "Nobody has said anything yet." : "Heard it differently? Say so."}</p>}
      {user ? (
        <form onSubmit={send}>
          <label>
            Your comment
            <textarea rows={3} maxLength={500} required value={text} onChange={(event) => setText(event.target.value)} />
          </label>
          <button className="button" disabled={sending || !text.trim()}>{sending ? "Sending" : "Post comment"}</button>
          {problem && <p className="problem" role="alert">{problem}</p>}
        </form>
      ) : (
        <p><Link className="button" to={`/register?next=${encodeURIComponent(pathname)}`}>Join to comment</Link></p>
      )}
    </section>
  );
}

export default Comments;
