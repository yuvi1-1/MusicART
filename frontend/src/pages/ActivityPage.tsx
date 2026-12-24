import { useEffect } from "react";
import { Link, Navigate } from "react-router-dom";
import { LoadFailed, Loading, Notice } from "../components/Notice";
import PrintCanvas from "../components/PrintCanvas";
import { api, useApi } from "../lib/api";
import { clearNews } from "../lib/news";
import { useUser } from "../lib/session";
import { ago, useTitle } from "../lib/words";
import type { Activity } from "../types";

function Sentence({ event }: { event: Activity }) {
  const who = <b>{event.person.username}</b>;
  if (event.kind === "follow") return <>{who} follows you</>;
  if (event.kind === "like") return <>{who} liked your print of {event.print!.albumName}</>;
  if (event.kind === "comment") return <>{who} commented on your print of {event.print!.albumName}</>;
  return <>{who} also commented on {event.print!.albumName}</>;
}

/** What happened around your prints while you were away. */
function ActivityPage() {
  const user = useUser();
  const { data, error, loading, reload } = useApi<{ seenAt: string | null; events: Activity[] }>(user ? "/activity" : null);
  useTitle("Activity");

  const isLoaded = Boolean(data);
  useEffect(() => {
    if (!isLoaded) return;
    clearNews();
    // If this fails the count simply comes back later.
    api("/activity/seen", { method: "POST" }).catch(() => {});
  }, [isLoaded]);

  if (!user) return <Navigate to="/login?next=/activity" replace />;
  if (loading) return <Loading what="activity" />;
  if (!data) return <LoadFailed message={error?.message ?? ""} onRetry={reload} />;

  return (
    <section className="again">
      <h1>Activity</h1>
      {data.events.length === 0 ? (
        <Notice title="Nothing yet">
          <p>Likes, comments and new followers show up here. Following people and commenting on their prints is a good way to start.</p>
          <Link className="button" to="/">See fresh prints</Link>
        </Notice>
      ) : (
        <ul className="activity">
          {data.events.map((event) => (
            <li key={event.id} className={!data.seenAt || event.at > data.seenAt ? "is-new" : undefined}>
              <Link to={event.print ? `/p/${event.print.id}` : `/@${event.person.handle}`}>
                {event.print ? <PrintCanvas art={event.print.art} label="" /> : <span className="no-print" />}
                <span>
                  <span><Sentence event={event} /></span>
                  {event.text && <q>{event.text}</q>}
                  <time dateTime={event.at}>{ago(event.at)}</time>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default ActivityPage;
