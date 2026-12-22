import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { LoadFailed, Loading, Notice } from "../components/Notice";
import { api, errorText, useApi } from "../lib/api";
import { useUser } from "../lib/session";
import { useTitle } from "../lib/words";
import type { Favorite } from "../types";

function SavedPage() {
  const user = useUser();
  const { data, error, loading, reload } = useApi<{ favorites: Favorite[] }>(user ? "/favorites/me" : null);
  const [problem, setProblem] = useState("");
  useTitle("Saved for later");

  if (!user) return <Navigate to="/login?next=/saved" replace />;
  if (loading) return <Loading what="saved albums" />;
  if (error) return <LoadFailed message={error.message} onRetry={reload} />;

  async function remove(albumId: string) {
    try {
      await api(`/favorites/${albumId}`, { method: "DELETE" });
      reload();
    } catch (caught) {
      setProblem(errorText(caught));
    }
  }

  const favorites = data?.favorites ?? [];
  return (
    <>
      <section className="again">
        <h1>Saved for later</h1>
        {problem && <p className="problem" role="alert">{problem}</p>}
      </section>
      {favorites.length === 0 ? (
        <Notice title="No albums saved yet">
          <p>Open an album and choose “Save for later” to keep it here.</p>
          <Link className="button" to="/search">Find an album</Link>
        </Notice>
      ) : (
        <ul className="albums">
          {favorites.map((album) => (
            <li key={album._id}>
              <Link to={`/album/${album.albumId}`}>
                <img src={album.artworkUrl} alt="" width="300" height="300" loading="lazy" />
                <b>{album.albumName}</b>
                <span>{album.artistName}</span>
              </Link>
              <button type="button" className="link" aria-label={`Remove ${album.albumName}`} onClick={() => remove(album.albumId)}>Remove</button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default SavedPage;
