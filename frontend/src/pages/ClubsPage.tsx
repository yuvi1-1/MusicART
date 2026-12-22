import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { LoadFailed, Loading } from "../components/Notice";
import { api, errorText, useApi } from "../lib/api";
import { useUser } from "../lib/session";
import { plural, useTitle } from "../lib/words";
import type { ClubSummary } from "../types";

function news(club: ClubSummary) {
  if (!club.round) return "No album picked yet";
  if (!club.round.isOpen) return `Finished ${club.round.albumName}. Time to pick the next one.`;
  if (!club.iAmDone) return `Hearing ${club.round.albumName}. Your print is missing.`;
  return `Hearing ${club.round.albumName}. Waiting for ${plural(club.waitingFor, "person", "people")}.`;
}

function ClubsPage() {
  const user = useUser();
  const navigate = useNavigate();
  const { data, error, loading, reload } = useApi<{ clubs: ClubSummary[] }>(user ? "/clubs" : null);
  const [name, setName] = useState("");
  const [problem, setProblem] = useState("");
  useTitle("Album clubs");

  if (!user) return <Navigate to="/login?next=/clubs" replace />;

  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      const { id } = await api<{ id: string }>("/clubs", { method: "POST", body: { name } });
      navigate(`/club/${id}`);
    } catch (caught) {
      setProblem(errorText(caught));
    }
  }

  return (
    <>
      <section className="again">
        <h1>Album clubs</h1>
        <p className="lead">
          One album a week with up to 8 friends. Everyone makes a print, and nobody sees anyone else’s until you are all done.
        </p>
      </section>

      {loading && <Loading what="clubs" />}
      {error && <LoadFailed message={error.message} onRetry={reload} />}
      {data && data.clubs.length > 0 && (
        <ul className="club-list">
          {data.clubs.map((club) => (
            <li key={club.id}>
              <Link to={`/club/${club.id}`}>
                <b>{club.name}</b>
                <span>{news(club)}</span>
                <span>{plural(club.memberCount, "member")}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <section>
        <h2>Start a club</h2>
        <form className="bio" onSubmit={create}>
          <label>
            Club name
            <input required maxLength={40} value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          <button className="button button-main">Start club</button>
          {problem && <p className="problem" role="alert">{problem}</p>}
        </form>
      </section>
    </>
  );
}

export default ClubsPage;
