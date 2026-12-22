import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import ColourBar from "../components/ColourBar";
import { LoadFailed, Loading, Notice } from "../components/Notice";
import PrintWall from "../components/PrintWall";
import Sleeve from "../components/Sleeve";
import { Stars } from "../components/Stars";
import { api, errorText, useApi } from "../lib/api";
import { useUser } from "../lib/session";
import { plural, titleWidth, useTitle } from "../lib/words";
import type { Album, Favorite, Print } from "../types";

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
  const { data, error, loading, reload } = useApi<{ album: Album; printCount: number; averageRating: number | null }>(`/music/albums/${id}`);
  const wall = useApi<{ prints: Print[] }>(`/music/albums/${id}/prints`);
  useTitle(data ? `${data.album.name} by ${data.album.artistName}` : undefined);

  if (loading) return <Loading what="album" />;
  if (error || !data) {
    if (error?.status === 404) {
      return <Notice title="That album is not in the catalogue"><Link className="button" to="/search">Search for another</Link></Notice>;
    }
    return <LoadFailed message={error?.message ?? ""} onRetry={reload} />;
  }

  const { album, printCount, averageRating } = data;
  return (
    <>
      <section className="album-head">
        <div className="album-cover">
          <img src={album.artworkUrl} alt={`Cover of ${album.name}`} width="600" height="600" />
          <ColourBar palette={album.palette} />
        </div>
        <div className="album-words">
          <h1 className={titleWidth(album.name)}>{album.name}</h1>
          <p className="album-artist">{album.artistName}</p>
          <p>
            {album.genre}
            {album.releaseDate && `, ${new Date(album.releaseDate).getUTCFullYear()}`}
          </p>
          {averageRating !== null && (
            <p className="album-rating">
              <Stars rating={Math.round(averageRating * 2) / 2} />
              {averageRating} from {plural(printCount, "print")}
            </p>
          )}
          <div className="actions">
            {album.tracks.length > 0 && <Link className="button button-main" to={`/album/${album.albumId}/new`}>Make your print</Link>}
            <SaveButton albumId={album.albumId} />
            {album.albumUrl && <a href={album.albumUrl} target="_blank" rel="noreferrer">Listen on Apple Music</a>}
          </div>
          {album.tracks.length === 0 && <p className="hint">Apple has no track list for this one, so it cannot be drawn.</p>}
        </div>
      </section>

      <section>
        <h2>How everyone heard it</h2>
        {wall.loading && <Loading what="prints" />}
        {wall.error && <LoadFailed message={wall.error.message} onRetry={wall.reload} />}
        {wall.data && wall.data.prints.length === 0 && <p>Nobody has drawn this one yet. Yours would be the first.</p>}
        {wall.data && wall.data.prints.length > 0 && <PrintWall prints={wall.data.prints} caption="person" />}
      </section>

      {album.tracks.length > 0 && (
        <section className="album-tracks">
          <h2>Songs</h2>
          <Sleeve album={album} />
        </section>
      )}
    </>
  );
}

export default AlbumPage;
