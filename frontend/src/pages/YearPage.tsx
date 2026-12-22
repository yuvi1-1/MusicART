import { Link } from "react-router-dom";
import { LoadFailed, Loading, Notice } from "../components/Notice";
import PrintCanvas from "../components/PrintCanvas";
import PrintWall from "../components/PrintWall";
import SearchForm from "../components/SearchForm";
import ShareActions from "../components/ShareActions";
import { Stars } from "../components/Stars";
import { useApi } from "../lib/api";
import { useUser } from "../lib/session";
import type { Poster } from "../lib/share";
import { FORMS, musicTime, plural, shortName, useTitle } from "../lib/words";
import type { Year } from "../types";

// A drawing of one or two albums does not look like a year yet.
const ENOUGH = 5;

const monthName = (index: number) => new Date(Date.UTC(2026, index, 1)).toLocaleDateString(undefined, { month: "long", timeZone: "UTC" });

function posterFor({ owner, year, facts, art }: Year): Poster {
  return {
    art: art!,
    title: `${owner.username}’s ${year}`,
    subtitle: `${plural(facts.albums, "album")}, ${musicTime(facts.seconds)} of music`,
    lines: facts.top.slice(0, 5).map((print, i) => `${i + 1}  ${shortName(print.albumName)}`),
    path: `/@${owner.handle}/${year}`,
  };
}

/** One person's year as one drawing, with a ring for every listen. */
function YearPage({ handle, year }: { handle: string; year: string }) {
  const user = useUser();
  const { data, error, loading, reload } = useApi<Year>(`/galleries/${encodeURIComponent(handle)}/years/${year}`);
  useTitle(data && `${data.owner.username}’s ${data.year} in one print`);

  if (loading) return <Loading what="year" />;
  if (!data) {
    if (error?.status === 404) return <Notice title={error.message}><Link className="button" to="/">Go home</Link></Notice>;
    return <LoadFailed message={error?.message ?? ""} onRetry={reload} />;
  }

  const { owner, facts, prints, art } = data;
  const isOwner = user?.handle === owner.handle;
  const gallery = `/@${owner.handle}`;

  if (!art) {
    return (
      <section className="again">
        <h1>{isOwner ? `Your ${data.year} starts here` : `Nothing from ${data.year} yet`}</h1>
        {isOwner ? (
          <>
            <p className="lead">Add the albums that made your year. Every one becomes a ring in a single drawing.</p>
            <SearchForm large />
          </>
        ) : (
          <p><Link to={gallery}>See {owner.username}’s gallery</Link></p>
        )}
      </section>
    );
  }

  return (
    <>
      <article className="exhibit">
        <div className="exhibit-print">
          <PrintCanvas art={art} label={`${owner.username}’s ${data.year}, drawn as ${plural(facts.listens, "ring")}`} drawOn />
          <p className="hint">
            Each ring is a listen, from the first at the centre to the latest at the edge. Wild ones shake. A full circle is five stars.
          </p>
        </div>
        <div className="exhibit-words">
          <h1><Link to={gallery}>{owner.username}</Link>’s {data.year}</h1>
          <p className="lead">{plural(facts.albums, "album")}, {musicTime(facts.seconds)} of music.</p>
          <ol className="best">
            {facts.top.map((print) => (
              <li key={print.id}>
                <Link to={`/p/${print.id}`}><b>{shortName(print.albumName)}</b> <span>{print.artistName}</span></Link>
                <Stars rating={print.art.rating} />
              </li>
            ))}
          </ol>
          {facts.artist && <p>Heard most: {facts.artist.name}, with {plural(facts.artist.albums, "album")}.</p>}
          {facts.mood && <p>Mostly {FORMS[facts.mood].many.toLowerCase()}, for listens that felt {FORMS[facts.mood].mood}.</p>}
          {facts.month && <p>{monthName(facts.month.index)} was the busiest month, with {plural(facts.month.listens, "listen")}.</p>}
          <ShareActions poster={posterFor(data)} path={`${gallery}/${data.year}`}>
            {!isOwner && <Link to={user ? `/@${user.handle}/${data.year}` : `/register?next=/me/${data.year}`}>Make yours</Link>}
          </ShareActions>
          {isOwner && prints.length < ENOUGH && (
            <div className="add-more">
              <p>Your drawing grows with every album. Add more from {data.year}:</p>
              <SearchForm />
            </div>
          )}
        </div>
      </article>
      <section>
        <h2>Every listen, in order</h2>
        <PrintWall prints={prints} caption="album" />
      </section>
    </>
  );
}

export default YearPage;
