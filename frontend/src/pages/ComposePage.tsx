import { useMemo, useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import ColourBar from "../components/ColourBar";
import MoodPrint from "../components/MoodPrint";
import { LoadFailed, Loading, Notice } from "../components/Notice";
import Sleeve from "../components/Sleeve";
import { StarInput } from "../components/Stars";
import { api, errorText, useApi } from "../lib/api";
import { addDraft } from "../lib/drafts";
import { useRoom } from "../lib/room";
import { getToken, useUser } from "../lib/session";
import { formFor, today, useTitle } from "../lib/words";
import type { Album, Art, LogInput, Print } from "../types";

const newSeed = () => Math.floor(Math.random() * 65536);

function Composer({ album, print, clubId }: { album: Album; print?: Print; clubId?: string }) {
  const navigate = useNavigate();
  const user = useUser();
  const [log, setLog] = useState<LogInput>(() => ({
    albumId: album.albumId,
    rating: print?.art.rating ?? 4,
    energy: print?.art.energy ?? 0.3,
    light: print?.art.light ?? 0.7,
    favouriteTrack: print?.art.favouriteTrack ?? null,
    seed: print?.art.seed ?? newSeed(),
    listenedOn: print?.listenedOn.slice(0, 10) ?? today(),
    note: print?.note ?? "",
    noteVisibility: print?.noteVisibility ?? "everyone",
    clubId,
  }));
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  const change = (part: Partial<LogInput>) => setLog((now) => ({ ...now, ...part }));

  const { rating, energy, light, favouriteTrack, seed } = log;
  const art = useMemo<Art>(
    () => ({
      palette: print?.art.palette ?? album.palette,
      bands: print?.art.bands ?? album.tracks.map((track) => Math.round(track.durationMs / 1000) || 180),
      rating, energy, light, favouriteTrack, seed,
    }),
    [album, print, rating, energy, light, favouriteTrack, seed]
  );

  async function hang(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setProblem("");
    try {
      if (!getToken()) {
        addDraft({ albumName: album.name, artistName: album.artistName, art, input: log });
        return navigate("/start");
      }
      const saved = await api<{ print: Print }>(print ? `/prints/${print.id}` : "/prints", { method: print ? "PUT" : "POST", body: log });
      navigate(clubId ? `/club/${clubId}` : `/p/${saved.print.id}`, { state: { fresh: true } });
    } catch (error) {
      setProblem(errorText(error));
      setSaving(false);
    }
  }

  useRoom(art.palette);

  return (
    <form className="compose" onSubmit={hang}>
      <div className="compose-print">
        <MoodPrint art={art} label={`Your print of ${album.name}. ${formFor(art).one}, ${rating} out of 5.`} onMood={(e, l) => change({ energy: e, light: l })} drawOn />
        <div className="compose-under">
          <ColourBar palette={art.palette} />
          <button type="button" className="link" onClick={() => change({ seed: newSeed() })}>Redraw</button>
        </div>
      </div>

      <div className="compose-words">
        <h1>{album.name}</h1>
        <p>{album.artistName}</p>

        <section>
          <h2>How did it feel?</h2>
          <p>Drag across the print. This one feels {formFor(art).mood}.</p>
        </section>

        <section>
          <h2>How good was it?</h2>
          <StarInput value={rating} onChange={(value) => change({ rating: value })} />
        </section>

        <section>
          <h2>Which song stayed with you?</h2>
          <Sleeve album={{ ...album, palette: art.palette }} favourite={favouriteTrack} onPick={(track) => change({ favouriteTrack: track })} />
        </section>

        <section className="fields">
          <label>
            When did you listen?
            <input type="date" required max={today()} value={log.listenedOn} onChange={(event) => change({ listenedOn: event.target.value })} />
          </label>
          <label>
            <span>Anything to remember? <span className="optional">Optional</span></span>
            <textarea rows={4} maxLength={2000} value={log.note} onChange={(event) => change({ note: event.target.value })} />
          </label>
          {log.note.trim() && (
            <fieldset>
              <legend>Who can read this note?</legend>
              <label><input type="radio" name="who" checked={log.noteVisibility === "everyone"} onChange={() => change({ noteVisibility: "everyone" })} /> Everyone</label>
              <label><input type="radio" name="who" checked={log.noteVisibility === "me"} onChange={() => change({ noteVisibility: "me" })} /> Only me</label>
            </fieldset>
          )}
        </section>

        <div className="compose-save">
          <button className="button button-main" disabled={saving}>{saving ? "Hanging" : print ? "Save changes" : "Hang this print"}</button>
          {clubId && <p className="hint">Your club sees it when everyone is done.</p>}
          {!user && <p className="hint">You can keep it with a free account afterwards.</p>}
          {problem && <p className="problem" role="alert">{problem}</p>}
        </div>
      </div>
    </form>
  );
}

/** Used for new prints (/album/:id/new) and for changing one (/p/:id/edit). */
function ComposePage() {
  const { id } = useParams();
  const clubId = useSearchParams()[0].get("club") ?? undefined;
  const editing = window.location.pathname.startsWith("/p/");
  const existing = useApi<{ print: Print }>(editing ? `/prints/${id}` : null);
  const albumId = editing ? existing.data?.print.albumId : id;
  const album = useApi<{ album: Album }>(albumId ? `/music/albums/${albumId}` : null);
  const user = useUser();
  useTitle(album.data ? `Print ${album.data.album.name}` : undefined);

  // A club print needs a member, so it cannot start as a draft.
  if (clubId && !user) return <Navigate to={`/login?next=${encodeURIComponent(`/album/${id}/new?club=${clubId}`)}`} replace />;

  const failed = existing.error ? existing : album.error ? album : null;
  if (failed) return <LoadFailed message={failed.error!.message} onRetry={failed.reload} />;
  if (existing.data && !existing.data.print.isOwner) {
    return <Notice title="This print belongs to someone else"><Link className="button" to={`/p/${id}`}>Back to the print</Link></Notice>;
  }
  if (!album.data) return <Loading what="album" />;
  if (!album.data.album.tracks.length) {
    return <Notice title="This album has no track list, so it cannot be drawn"><Link className="button" to="/search">Search for another</Link></Notice>;
  }
  return <Composer key={id} album={album.data.album} print={existing.data?.print} clubId={clubId} />;
}

export default ComposePage;
