import { useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { LoadFailed, Loading, Notice } from "../components/Notice";
import PrintCanvas from "../components/PrintCanvas";
import PrintWall from "../components/PrintWall";
import SearchForm from "../components/SearchForm";
import ShareActions from "../components/ShareActions";
import { useApi } from "../lib/api";
import { DUET } from "../lib/samples";
import { useUser } from "../lib/session";
import { shareLink, type Poster } from "../lib/share";
import { plural, shortName, useTitle } from "../lib/words";
import type { Connection, Duet, Pair, Print } from "../types";

function inTune({ percent, sharedCount }: Duet) {
  return percent === null ? "No albums in common yet" : `${percent}% in tune across ${plural(sharedCount, "album")}`;
}

function posterFor(duet: Duet): Poster {
  const [left, right] = duet.people;
  return {
    art: duet.art!,
    title: `${left.username} and ${right.username}`,
    subtitle: inTune(duet),
    lines: [
      ...duet.agree.slice(0, 1).map((pair) => `Agree on ${shortName(pair.left.albumName)}`),
      ...duet.fight.slice(0, 2).map((pair) => `Fight about ${shortName(pair.left.albumName)}`),
    ],
    path: `/duet/${left.handle}/${right.handle}`,
  };
}

function Ratings({ title, pairs }: { title: string; pairs: Pair[] }) {
  if (!pairs.length) return null;
  return (
    <section className="ratings">
      <h2>{title}</h2>
      <ul>
        {pairs.map(({ left, right }) => (
          <li key={left.id}>
            <Link to={`/album/${left.albumId}`}><b>{shortName(left.albumName)}</b> <span>{left.artistName}</span></Link>
            <span>
              {left.user.username} <Link to={`/p/${left.id}`}>{left.art.rating}</Link>, {right.user.username} <Link to={`/p/${right.id}`}>{right.art.rating}</Link>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Loved({ from, to, prints }: { from: string; to: string; prints: Print[] }) {
  if (!prints.length) return null;
  return (
    <section>
      <h2>{from} loves these, and {to} has not heard them</h2>
      <PrintWall prints={prints} caption="album" />
    </section>
  );
}

/** Two people, one print. */
export function DuetPage() {
  const { left = "", right = "" } = useParams();
  const user = useUser();
  const { data, error, loading, reload } = useApi<Duet>(`/duets/${encodeURIComponent(left)}/${encodeURIComponent(right)}`);
  useTitle(data && `${data.people[0].username} and ${data.people[1].username}, a duet`);

  if (loading) return <Loading what="duet" />;
  if (!data) {
    if (error && error.status >= 400 && error.status < 500) {
      return <Notice title={error.message}><Link className="button" to="/">Go home</Link></Notice>;
    }
    return <LoadFailed message={error?.message ?? ""} onRetry={reload} />;
  }

  const [a, b] = data.people;
  const me = data.people.findIndex((person) => person.handle === user?.handle);

  if (!data.isReady) {
    const empty = data.counts[0] === 0 ? 0 : 1;
    const other = data.people[1 - empty];
    const loved = empty === 0 ? data.forLeft : data.forRight;
    return (
      <>
        <section className="again">
          <h1>{a.username} and {b.username}</h1>
          {me === empty ? (
            <>
              <p className="lead">Your half is empty. Make one print and your duet with {other.username} appears.</p>
              <SearchForm large />
            </>
          ) : (
            <p className="lead">{data.people[empty].username} has no prints yet. This duet appears as soon as they make one.</p>
          )}
        </section>
        {me === empty && loved.length > 0 && (
          <section>
            <h2>Or start with one {other.username} loves</h2>
            <PrintWall prints={loved} caption="album" linkTo="album" />
          </section>
        )}
      </>
    );
  }

  return (
    <>
      <article className="exhibit">
        <div className="exhibit-print">
          <PrintCanvas art={data.art!} label={`A duet. ${a.username} on the left, ${b.username} on the right. ${inTune(data)}.`} drawOn />
          <p className="sides"><Link to={`/@${a.handle}`}>{a.username}</Link><Link to={`/@${b.handle}`}>{b.username}</Link></p>
          <p className="hint">
            Albums you both heard are at the centre. A half ring reaches the bottom at five stars, and shakes when the listen felt wild.
          </p>
        </div>
        <div className="exhibit-words">
          <h1>{a.username} and {b.username}</h1>
          <p className="lead">{inTune(data)}.</p>
          <Ratings title="In agreement" pairs={data.agree} />
          <Ratings title="Worth a fight" pairs={data.fight} />
          {data.artists.length > 0 && <p>Both hear {data.artists.join(", ")}, on different albums.</p>}
          <ShareActions poster={posterFor(data)} path={`/duet/${a.handle}/${b.handle}`}>
            {me === -1 && <Link to={`/duet/${a.handle}`}>Make yours with {a.username}</Link>}
          </ShareActions>
        </div>
      </article>
      <Loved from={a.username} to={b.username} prints={data.forRight} />
      <Loved from={b.username} to={a.username} prints={data.forLeft} />
    </>
  );
}

/** The link someone sends to a friend: /duet/asha. */
export function DuetInvitePage() {
  const { left = "" } = useParams();
  const user = useUser();
  const [message, setMessage] = useState("");
  const { data, error, loading, reload } = useApi<{ owner: { username: string; handle: string }; follow: Connection }>(
    `/galleries/${encodeURIComponent(left)}`
  );
  useTitle(data && `Make a duet with ${data.owner.username}`);

  if (loading) return <Loading what="duet" />;
  if (!data) {
    if (error?.status === 404) return <Notice title={error.message}><Link className="button" to="/">Go home</Link></Notice>;
    return <LoadFailed message={error?.message ?? ""} onRetry={reload} />;
  }

  const { owner } = data;
  if (user && user.handle !== owner.handle) return <Navigate to={`/duet/${owner.handle}/${user.handle}`} replace />;
  const next = `?next=${encodeURIComponent(`/duet/${owner.handle}`)}`;

  return (
    <article className="exhibit">
      <div className="exhibit-print">
        <PrintCanvas art={DUET} label="A sample duet. Two people’s albums, one half each." drawOn />
      </div>
      <div className="exhibit-words">
        <h1>{user ? "Make a duet with a friend" : `Make a duet with ${owner.username}`}</h1>
        <p className="lead">
          Two people, one print. See which albums you hear the same way, which ones you would fight about, and what to play each other next.
        </p>
        {user ? (
          <>
            <div className="actions">
              <button
                type="button"
                className="button button-main"
                onClick={async () => setMessage(await shareLink("How alike is our music taste? Make a duet with me:", `${location.origin}/duet/${owner.handle}`))}
              >
                Invite a friend
              </button>
              <Link to={`/@${owner.handle}`}>Back to your gallery</Link>
            </div>
            <p className="hint" role="status">{message}</p>
            <p className="hint">If they are already here, open their gallery and choose Duet.</p>
          </>
        ) : (
          <div className="actions">
            <Link className="button button-main" to={`/register${next}`}>Create an account to start</Link>
            <Link to={`/login${next}`}>I have an account</Link>
          </div>
        )}
      </div>
    </article>
  );
}
