import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import AddToList from "../components/AddToList";
import BigTitle from "../components/BigTitle";
import { AppLinks, FullAlbum } from "../components/ListenOn";
import { LoadFailed, Loading, Notice, PartFailed } from "../components/Notice";
import PlayablePrint from "../components/PlayablePrint";
import PrintWall from "../components/PrintWall";
import { ListCards } from "../components/Shelf";
import Sleeve from "../components/Sleeve";
import SleeveNotes from "../components/SleeveNotes";
import { Stars } from "../components/Stars";
import { api, errorText, useApi } from "../lib/api";
import { plainArt } from "../lib/plainArt";
import { useRoom } from "../lib/room";
import { useUser } from "../lib/session";
import { plural, shortCredit, useTitle } from "../lib/words";
import type { Album, AlbumList, AlbumStory, Favorite, Print } from "../types";

function SaveButton({ albumId }: { albumId: string }) {
  const user = useUser();
  const navigate = useNavigate();
  const { data } = useApi<{ favorites: Favorite[] }>(user ? "/favorites/me" : null);
  const [changed, setChanged] = useState<boolean | null>(null);
  const [problem, setProblem] = useState("");
  const saved = changed ?? data?.favorites.some((favorite) => favorite.albumId === albumId) ?? false;

  async function toggle() {
    if (!user) return navigate(`/login?next=/album/${albumId}`);
    setProblem("");
    setChanged(!saved);
    try {
      if (saved) await api(`/favorites/${albumId}`, { method: "DELETE" });
      else await api("/favorites", { method: "POST", body: { albumId } });
    } catch (error) {
      setChanged(saved);
      setProblem(errorText(error));
    }
  }

  return (
    <>
      <button type="button" className="button" aria-pressed={saved} onClick={toggle}>{saved ? "Saved" : "Save for later"}</button>
      {problem && <span className="problem" role="alert">{problem}</span>}
    </>
  );
}

function AlbumPage() {
  const { id } = useParams();
  const { data, error, loading, reload } = useApi<{ album: Album; printCount: number; averageRating: number | null; hasYoutube: boolean }>(`/music/albums/${id}`);
  const wall = useApi<{ prints: Print[] }>(data ? `/music/albums/${id}/prints` : null);
  const about = useApi<{ story: AlbumStory | null }>(data ? `/music/albums/${id}/story` : null);
  const lists = useApi<{ lists: AlbumList[] }>(data ? `/music/albums/${id}/lists` : null);
  const album = data?.album;
  const art = useMemo(() => album && plainArt(album), [album]);
  useRoom(album?.palette);
  useTitle(album ? `${album.name} by ${album.artistName}` : undefined);

  if (loading) return <Loading what="album" />;
  if (!data || !album || !art) {
    if (error?.status === 404) {
      return <Notice title="That album is not in the catalogue"><Link className="button" to="/search">Search for another</Link></Notice>;
    }
    return <LoadFailed message={error?.message ?? ""} onRetry={reload} />;
  }

  const story = about.data?.story;
  const hasSongs = album.tracks.length > 0;
  return (
    <>
      <header className="record-head">
        <BigTitle title={album.name} />
        <img src={album.artworkUrl} alt={`Cover of ${album.name}`} width="600" height="600" />
        <div className="record-words">
          <p className="album-artist">{album.artistId ? <Link to={`/artist/${album.artistId}`}>{shortCredit(album.artistName)}</Link> : shortCredit(album.artistName)}</p>
          <p>
            {album.genre}
            {album.releaseDate && `, ${new Date(album.releaseDate).getUTCFullYear()}`}
          </p>
          {data.averageRating !== null && (
            <p className="album-rating">
              <Stars rating={Math.round(data.averageRating * 2) / 2} />
              {data.averageRating} from {plural(data.printCount, "print")}
            </p>
          )}
          <div className="actions">
            {hasSongs && <Link className="button button-main" to={`/album/${album.albumId}/new`}>Make your print</Link>}
            <SaveButton albumId={album.albumId} />
            <AddToList key={album.albumId} albumId={album.albumId} />
          </div>
          {!hasSongs && <p className="hint">Apple has no track list for this one, so it cannot be drawn.</p>}
        </div>
      </header>

      {hasSongs && (
        <section className="record" aria-label="Songs">
          <PlayablePrint album={album} art={art} label={`${album.name}, drawn. ${plural(album.tracks.length, "song")}, one band each.`} drawOn />
          <div className="record-songs">
            <Sleeve album={album} />
            <AppLinks label="Hear it in your app" linkTo={(app) => app.album(album, story ?? undefined)} />
            <FullAlbum album={album} ids={story ?? {}} hasYoutube={data.hasYoutube} />
          </div>
        </section>
      )}

      {about.loading && <Loading what="story" />}
      {about.error && <PartFailed message={about.error.message} onRetry={about.reload} />}
      {story && (story.text.length > 0 || story.facts.length > 0) && (
        <SleeveNotes title={story.kind === "film" ? "The film" : "The story"} story={story} />
      )}

      {about.data && !story?.text.length && album.artistId && (
        <p>
          Wikipedia has no page for this album. <Link to={`/artist/${album.artistId}`}>Read about the artist</Link>
        </p>
      )}

      <div className="neutral">
        <section>
          <h2>How everyone heard it</h2>
          {wall.loading && <Loading what="prints" />}
          {wall.error && <LoadFailed message={wall.error.message} onRetry={wall.reload} />}
          {wall.data?.prints.length === 0 && (
            <p>
              Nobody has drawn this one yet. {hasSongs && <Link to={`/album/${album.albumId}/new`}>Make the first print</Link>}
            </p>
          )}
          {wall.data && wall.data.prints.length > 0 && <PrintWall prints={wall.data.prints} caption="person" />}
        </section>
        {lists.data && lists.data.lists.length > 0 && (
          <section>
            <h2>On these lists</h2>
            <ListCards lists={lists.data.lists} showOwner />
          </section>
        )}
      </div>
    </>
  );
}

export default AlbumPage;
