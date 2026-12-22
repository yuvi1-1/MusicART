import { useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { LoadFailed, Loading, Notice } from "../components/Notice";
import { api, errorText, useApi } from "../lib/api";
import { useUser } from "../lib/session";
import { useTitle } from "../lib/words";

interface Invite {
  name: string;
  members: string[];
  albumName: string | null;
  isFull: boolean;
  clubId: string | null;
}

function JoinPage() {
  const { code = "" } = useParams();
  const user = useUser();
  const navigate = useNavigate();
  const { data, error, loading, reload } = useApi<Invite>(`/clubs/join/${encodeURIComponent(code)}`);
  const [problem, setProblem] = useState("");
  useTitle(data && `Join ${data.name}`);

  if (loading) return <Loading what="invite" />;
  if (!data) {
    if (error?.status === 404) return <Notice title={error.message}><Link className="button" to="/">Go home</Link></Notice>;
    return <LoadFailed message={error?.message ?? ""} onRetry={reload} />;
  }
  if (data.clubId) return <Navigate to={`/club/${data.clubId}`} replace />;

  async function join() {
    try {
      const { id } = await api<{ id: string }>(`/clubs/join/${encodeURIComponent(code)}`, { method: "POST" });
      navigate(`/club/${id}`, { replace: true });
    } catch (caught) {
      setProblem(errorText(caught));
    }
  }

  const next = `?next=${encodeURIComponent(`/join/${code}`)}`;
  return (
    <section className="again">
      <h1>Join {data.name}</h1>
      <p className="lead">
        {data.members.length === 1
          ? `${data.members[0]} invited you to hear one album a week together.`
          : `${data.members.join(", ")} hear one album a week together.`}{" "}
        Everyone makes a print of it, and nobody sees the others until you are all done.
      </p>
      {data.albumName && <p className="lead">This week’s album is {data.albumName}.</p>}
      {data.isFull ? (
        <p className="problem">This club is full. Clubs have 8 members at most.</p>
      ) : (
        <div className="actions">
          {user ? (
            <button type="button" className="button button-main" onClick={join}>Join club</button>
          ) : (
            <>
              <Link className="button button-main" to={`/register${next}`}>Create an account to join</Link>
              <Link to={`/login${next}`}>I have an account</Link>
            </>
          )}
        </div>
      )}
      {problem && <p className="problem" role="alert">{problem}</p>}
    </section>
  );
}

export default JoinPage;
