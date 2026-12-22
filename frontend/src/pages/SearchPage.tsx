import { Link, useSearchParams } from "react-router-dom";
import { LoadFailed, Loading, Notice } from "../components/Notice";
import PeopleList from "../components/PeopleList";
import SearchForm from "../components/SearchForm";
import { useApi } from "../lib/api";
import { useTitle } from "../lib/words";
import type { AlbumSummary, FoundPerson } from "../types";

function SearchPage() {
  const [params] = useSearchParams();
  const term = params.get("q")?.trim() ?? "";
  const { data, error, loading, reload } = useApi<{ albums: AlbumSummary[]; limited: boolean }>(
    term ? `/music/search?q=${encodeURIComponent(term)}` : null
  );
  const people = useApi<{ people: FoundPerson[] }>(term ? `/people?q=${encodeURIComponent(term)}` : null);
  useTitle(term ? `“${term}”` : "Search");

  return (
    <>
      <section className="again">
        <h1>{term ? "Pick the album" : "Find an album"}</h1>
        <SearchForm large key={term} start={term} autoFocus={!term} />
        {!term && <p className="hint">Looking for a friend? Type their MusicART name.</p>}
      </section>
      {loading && <Loading what="albums" />}
      {error && <LoadFailed message={error.message} onRetry={reload} />}
      {people.data && people.data.people.length > 0 && (
        <section>
          <h2>People</h2>
          <PeopleList people={people.data.people} />
        </section>
      )}
      {data?.limited && <p className="hint">Music search is busy, so these are only albums people here have opened before.</p>}
      {data && data.albums.length === 0 && (
        <Notice title={`Nothing found for “${term}”`}>
          <p>Check the spelling, or try the artist’s name.</p>
        </Notice>
      )}
      {data && data.albums.length > 0 && (
        <ul className="albums">
          {data.albums.map((album) => (
            <li key={album.albumId}>
              <Link to={`/album/${album.albumId}`}>
                <img src={album.artworkUrl} alt="" width="300" height="300" loading="lazy" />
                <b>{album.name}</b>
                <span>{album.artistName}</span>
                {album.releaseDate && <span>{new Date(album.releaseDate).getUTCFullYear()}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default SearchPage;
