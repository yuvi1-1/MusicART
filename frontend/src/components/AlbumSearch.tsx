import { useState, type FormEvent } from "react";
import { useApi } from "../lib/api";
import type { AlbumSummary } from "../types";

interface Props {
  /** What the box is for, for screen readers. */
  label: string;
  /** What the button under each album says. */
  button: string;
  onPick: (album: AlbumSummary) => Promise<void>;
  /** Albums already chosen. */
  taken?: string[];
  takenText?: string;
  /** Close the results after a pick. */
  closes?: boolean;
}

/** Find an album and choose it, without leaving the page. */
function AlbumSearch({ label, button, onPick, taken = [], takenText = "Added", closes = false }: Props) {
  const [text, setText] = useState("");
  const [term, setTerm] = useState("");
  const [picking, setPicking] = useState("");
  const [problem, setProblem] = useState("");
  const { data, error, loading } = useApi<{ albums: AlbumSummary[] }>(term ? `/music/search?q=${encodeURIComponent(term)}` : null);

  async function pick(album: AlbumSummary) {
    setProblem("");
    setPicking(album.albumId);
    try {
      await onPick(album);
      if (closes) {
        setText("");
        setTerm("");
      }
    } catch (caught) {
      setProblem(caught instanceof Error ? caught.message : "Something went wrong. Try again.");
    }
    setPicking("");
  }

  function search(event: FormEvent) {
    event.preventDefault();
    setTerm(text.trim());
  }

  return (
    <div className="picker">
      <form role="search" className="search search-large" onSubmit={search}>
        <input type="search" aria-label={label} placeholder="Album or artist" maxLength={80} value={text} onChange={(event) => setText(event.target.value)} />
        <button type="submit">Search</button>
      </form>
      {(problem || error) && <p className="problem" role="alert">{problem || error?.message}</p>}
      {loading && <p className="hint" role="status">Searching</p>}
      {data?.albums.length === 0 && <p>Nothing found. Check the spelling, or try the artist’s name.</p>}
      {data && data.albums.length > 0 && (
        <ul className="albums">
          {data.albums.slice(0, 12).map((album) => {
            const isTaken = taken.includes(album.albumId);
            return (
              <li key={album.albumId}>
                <img src={album.artworkUrl} alt="" width="300" height="300" loading="lazy" />
                <b>{album.name}</b>
                <span>{album.artistName}</span>
                <button
                  type="button"
                  className="button"
                  disabled={isTaken || Boolean(picking)}
                  aria-label={isTaken ? `${album.name}, ${takenText}` : `${button}: ${album.name}`}
                  onClick={() => pick(album)}
                >
                  {isTaken ? takenText : picking === album.albumId ? "One moment" : button}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default AlbumSearch;
